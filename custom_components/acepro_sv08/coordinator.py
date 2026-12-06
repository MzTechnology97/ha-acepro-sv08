"""Push coordinator: merges Moonraker status updates for the ACE entities."""

from __future__ import annotations

import logging
import time
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import CALLBACK_TYPE, HomeAssistant, callback
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator

from .const import (
    DOMAIN,
    OBJ_ACE,
    OBJ_ENABLE_PIN,
    OBJ_EXTRUDER,
    OBJ_PRINT_STATS,
    OBJ_UNIT,
    TEMPERATURE_SENSORS,
    UPDATE_THROTTLE,
)
from .moonraker import MoonrakerClient
from .rules import PrinterView, find_slot

_LOGGER = logging.getLogger(__name__)

LIBRARY_CACHE_SECONDS = 60.0


def merge_status(
    current: dict[str, dict[str, Any]], update: dict[str, Any], full: bool = False
) -> dict[str, dict[str, Any]]:
    """Merge a Klipper status update into the current per-object state.

    Klipper sends only the fields that changed since the last update; a
    changed field always carries its whole value (lists and nested dicts
    included), so the merge is per object and per top-level field. A full
    snapshot (the subscribe reply) replaces each object it contains.
    """
    merged = dict(current)
    for name, fields in (update or {}).items():
        if not isinstance(fields, dict):
            continue
        if full or name not in merged:
            merged[name] = dict(fields)
        else:
            merged[name] = {**merged[name], **fields}
    return merged


def rgb_hex(color: Any) -> str | None:
    """#rrggbb from the driver's [r, g, b]; None otherwise."""
    if (
        isinstance(color, (list, tuple))
        and len(color) >= 3
        and all(isinstance(c, int) and 0 <= c <= 255 for c in color[:3])
    ):
        return "#{:02x}{:02x}{:02x}".format(*color[:3])
    return None


class AceCoordinator(DataUpdateCoordinator[dict[str, dict[str, Any]]]):
    """Holds the latest printer status; Moonraker pushes, nothing is polled."""

    config_entry: ConfigEntry

    def __init__(
        self, hass: HomeAssistant, entry: ConfigEntry, client: MoonrakerClient | None = None
    ) -> None:
        super().__init__(
            hass,
            _LOGGER,
            config_entry=entry,
            name=f"{DOMAIN} {entry.title}",
            update_interval=None,
        )
        self.client = client
        self.data = {}
        self.connected = False
        self.klippy_ready = False
        self._flush_handle: CALLBACK_TYPE | None = None
        self._library: dict[str, Any] | None = None
        self._library_time = 0.0

    async def _async_update_data(self) -> dict[str, dict[str, Any]]:
        return self.data

    # --------------------------------------------------------- client hooks

    @callback
    def handle_status(self, status: dict[str, Any], full: bool = False) -> None:
        self.data = merge_status(self.data, status, full)
        if full:
            self._flush()
        elif self._flush_handle is None:
            self._flush_handle = self.hass.loop.call_later(
                UPDATE_THROTTLE, self._flush
            ).cancel

    @callback
    def handle_state(self, connected: bool, klippy_ready: bool) -> None:
        self.connected = connected
        self.klippy_ready = klippy_ready
        if not (connected and klippy_ready):
            self._cancel_flush()
        self.last_update_success = self.available
        self.async_update_listeners()

    @callback
    def _flush(self) -> None:
        self._cancel_flush()
        self.async_set_updated_data(self.data)

    @callback
    def _cancel_flush(self) -> None:
        if self._flush_handle is not None:
            self._flush_handle()
            self._flush_handle = None

    @callback
    def async_shutdown_flush(self) -> None:
        self._cancel_flush()

    # ------------------------------------------------------------- accessors

    @property
    def available(self) -> bool:
        return self.connected and self.klippy_ready and bool(self.data.get(OBJ_ACE))

    @property
    def ace(self) -> dict[str, Any] | None:
        return self.data.get(OBJ_ACE) if self.available else None

    @property
    def unit(self) -> dict[str, Any] | None:
        return self.data.get(OBJ_UNIT) if self.available else None

    @property
    def print_state(self) -> str | None:
        return (self.data.get(OBJ_PRINT_STATS) or {}).get("state")

    @property
    def enabled(self) -> bool:
        """output_pin ACE_Pro; ACE support counts as on without the pin."""
        pin = self.data.get(OBJ_ENABLE_PIN)
        return True if pin is None else bool(pin.get("value"))

    @property
    def view(self) -> PrinterView:
        return PrinterView(
            self.available, self.ace, self.unit, self.print_state, self.enabled
        )

    def slot(self, index: int) -> dict[str, Any] | None:
        return find_slot(self.unit, index)

    def temperature(self, obj: str) -> float | None:
        if not self.available:
            return None
        value = (self.data.get(obj) or {}).get("temperature")
        return value if isinstance(value, (int, float)) else None

    def card_payload(self) -> dict[str, Any]:
        """Live data for the Lovelace card."""
        return {
            "entry_id": self.config_entry.entry_id,
            "title": self.config_entry.title,
            "connected": self.connected,
            "klippy_ready": self.klippy_ready,
            "ace": self.ace,
            "unit": self.unit,
            "print_state": self.print_state,
            "enabled": self.enabled,
            "extruder": self.data.get(OBJ_EXTRUDER) if self.available else None,
            "temperatures": {
                key: self.temperature(obj) for obj, key in TEMPERATURE_SENSORS.items()
            },
        }

    async def async_get_library(self, force: bool = False) -> dict[str, Any]:
        """ace.filaments (~44 kB, not followed live), read on demand and cached for a minute."""
        now = time.monotonic()
        if not force and self._library is not None and now - self._library_time < LIBRARY_CACHE_SECONDS:
            return self._library
        status = await self.client.query({OBJ_ACE: ["filaments"]})
        library = (status.get(OBJ_ACE) or {}).get("filaments")
        self._library = library if isinstance(library, dict) else {}
        self._library_time = now
        return self._library
