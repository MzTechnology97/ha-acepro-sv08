"""Actions (services) for the ACE, with the Mainsail panel lock rules."""

from __future__ import annotations

from collections.abc import Callable
import logging
from typing import TYPE_CHECKING, Any

import voluptuous as vol

from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant, ServiceCall, callback
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError
from homeassistant.helpers import config_validation as cv

from . import rules
from .const import DOMAIN, DRY_MATERIALS, EVENT_COMMAND_FAILED, LOGIC_SWITCHES, SLOTS
from .rules import EXTERNAL_SLOT, TEMP_MAX, TEMP_MIN
from .moonraker import MoonrakerError

if TYPE_CHECKING:
    from .coordinator import AceCoordinator

_LOGGER = logging.getLogger(__name__)

ATTR_ENTRY_ID = "entry_id"
ATTR_WAIT = "wait"

SHORT_TIMEOUT = 120.0

BASE = {vol.Optional(ATTR_ENTRY_ID): cv.string}
WAIT = {vol.Optional(ATTR_WAIT, default=False): cv.boolean}
SLOT = vol.All(vol.Coerce(int), vol.Range(min=1, max=SLOTS))
# the slot editor also takes the external spool as slot 5
EDIT_SLOT = vol.All(vol.Coerce(int), vol.Range(min=1, max=EXTERNAL_SLOT))

SCHEMAS: dict[str, vol.Schema] = {
    "load_slot": vol.Schema(
        {**BASE, **WAIT, vol.Required("slot"): SLOT}
    ),
    "unload": vol.Schema({**BASE, **WAIT}),
    "dry_start": vol.Schema(
        {**BASE, vol.Required("material"): vol.All(cv.string, vol.Upper, vol.In(DRY_MATERIALS))}
    ),
    "dry_stop": vol.Schema(BASE),
    "set_logic": vol.Schema(
        {**BASE, vol.Required("name"): vol.In(LOGIC_SWITCHES), vol.Required("enabled"): cv.boolean}
    ),
    "rfid_scan": vol.Schema({**BASE, vol.Optional("slot"): SLOT}),
    "assign_slot": vol.Schema(
        {
            **BASE,
            vol.Required("slot"): EDIT_SLOT,
            vol.Required("filament_id"): cv.string,
            vol.Optional("color"): cv.string,
        }
    ),
    "set_slot": vol.Schema(
        {
            **BASE,
            vol.Required("slot"): EDIT_SLOT,
            vol.Required("material"): cv.string,
            vol.Required("color"): cv.string,
            vol.Required("temp"): vol.All(vol.Coerce(int), vol.Range(min=TEMP_MIN, max=TEMP_MAX)),
            vol.Optional("preset", default=""): vol.Any(None, cv.string),
        }
    ),
    "clear_slot": vol.Schema({**BASE, vol.Required("slot"): EDIT_SLOT}),
}

# Builders of rules.py for each action.
BUILDERS: dict[str, Callable[[rules.PrinterView, dict[str, Any]], str]] = {
    "load_slot": lambda v, d: rules.build_load(v, d["slot"]),
    "unload": lambda v, d: rules.build_unload(v),
    "dry_start": lambda v, d: rules.build_dry_start(v, d["material"]),
    "dry_stop": lambda v, d: rules.build_dry_stop(v),
    "set_logic": lambda v, d: rules.build_set_logic(v, d["name"], d["enabled"]),
    "rfid_scan": lambda v, d: rules.build_rfid_scan(v, d.get("slot")),
    "assign_slot": lambda v, d: rules.build_assign_slot(v, d["slot"], d["filament_id"], d.get("color")),
    "set_slot": lambda v, d: rules.build_set_slot(
        v, d["slot"], d["material"], d["color"], d["temp"], d.get("preset")
    ),
    "clear_slot": lambda v, d: rules.build_clear_slot(v, d["slot"]),
}

# A tool change heats, cuts and purges for minutes: by default the action
# returns once Moonraker has the command; a failure is logged and fired as
# acepro_sv08_command_failed.
LONG_COMMANDS = ("load_slot", "unload")


def get_coordinator(hass: HomeAssistant, entry_id: str | None) -> AceCoordinator:
    """The coordinator of entry_id, or of the only loaded entry."""
    entries = [
        entry
        for entry in hass.config_entries.async_entries(DOMAIN)
        if entry.state is ConfigEntryState.LOADED
    ]
    if entry_id:
        for entry in entries:
            if entry.entry_id == entry_id:
                return entry.runtime_data
        raise ServiceValidationError(
            translation_domain=DOMAIN,
            translation_key="entry_not_found",
            translation_placeholders={"entry_id": entry_id},
        )
    if len(entries) == 1:
        return entries[0].runtime_data
    raise ServiceValidationError(
        translation_domain=DOMAIN,
        translation_key="entry_required" if entries else "no_entry",
    )


def refused(err: rules.CommandRefused) -> ServiceValidationError:
    return ServiceValidationError(
        translation_domain=DOMAIN,
        translation_key=err.key,
        translation_placeholders=err.placeholders,
    )


async def async_run_gcode(
    hass: HomeAssistant,
    coordinator: AceCoordinator,
    gcode: str,
    *,
    wait: bool = True,
    timeout: float | None = SHORT_TIMEOUT,
) -> None:
    """Send G-code; raise on failure, or report it in the background."""
    _LOGGER.debug("ACE command: %s", gcode)
    if wait:
        try:
            await coordinator.client.gcode(gcode, timeout=timeout)
        except MoonrakerError as err:
            raise HomeAssistantError(
                translation_domain=DOMAIN,
                translation_key="command_failed",
                translation_placeholders={"command": gcode, "error": str(err)},
            ) from err
        return

    async def _background() -> None:
        try:
            await coordinator.client.gcode(gcode, timeout=timeout)
        except MoonrakerError as err:
            _LOGGER.error("ACE command %s failed: %s", gcode, err)
            hass.bus.async_fire(
                EVENT_COMMAND_FAILED,
                {
                    "entry_id": coordinator.config_entry.entry_id,
                    "command": gcode,
                    "error": str(err),
                },
            )

    coordinator.config_entry.async_create_background_task(
        hass, _background(), f"{DOMAIN} {gcode.split(' ', 1)[0]}"
    )


@callback
def async_setup_services(hass: HomeAssistant) -> None:
    def _make_handler(name: str):
        build = BUILDERS[name]

        async def _handle(call: ServiceCall) -> None:
            coordinator = get_coordinator(hass, call.data.get(ATTR_ENTRY_ID))
            try:
                gcode = build(coordinator.view, call.data)
            except rules.CommandRefused as err:
                raise refused(err) from err
            if name in LONG_COMMANDS:
                await async_run_gcode(
                    hass, coordinator, gcode, wait=call.data[ATTR_WAIT], timeout=None
                )
            else:
                await async_run_gcode(hass, coordinator, gcode)

        return _handle

    for name, schema in SCHEMAS.items():
        hass.services.async_register(DOMAIN, name, _make_handler(name), schema=schema)


def sorted_library(library: dict[str, Any]) -> list[dict[str, Any]]:
    """User profiles first, then system ones, each by name (as the card lists them)."""
    items = [
        {**f, "system": f.get("source") == "system"}
        for f in library.values()
        if isinstance(f, dict) and f.get("id")
    ]
    return sorted(items, key=lambda f: (f["system"], str(f.get("name") or f["id"]).lower()))
