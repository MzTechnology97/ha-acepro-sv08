"""Switches for the driver behaviours of the Mainsail ACE settings menu (ACE_SET_LOGIC)."""

from __future__ import annotations

from typing import Any

from homeassistant.components.switch import SwitchEntity
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from . import rules
from .const import LOGIC_SWITCHES
from .coordinator import AceCoordinator
from .entity import AceEntity
from .services import async_run_gcode, refused

SWITCHES: dict[str, tuple[str, str]] = {
    "spool_handoff": ("Spool handoff", "mdi:swap-horizontal"),
    "stall_pause": ("Pause on filament stall", "mdi:pause-octagon-outline"),
    "prefer_loaded": ("Prefer loaded identical spool", "mdi:debug-step-into"),
    "auto_unload": ("Unload after print", "mdi:tray-arrow-up"),
    "orbiter_first": ("ACE idle while unloading", "mdi:cog-pause-outline"),
    "slot_pa": ("Spool pressure advance", "mdi:chart-bell-curve"),
}


async def async_setup_entry(
    hass: HomeAssistant, entry, async_add_entities: AddEntitiesCallback
) -> None:
    coordinator: AceCoordinator = entry.runtime_data
    async_add_entities(LogicSwitch(coordinator, name) for name in LOGIC_SWITCHES)


class LogicSwitch(AceEntity, SwitchEntity):
    """Unavailable while the driver does not report the behaviour (slot_pa before 8551655)."""

    _attr_entity_category = EntityCategory.CONFIG

    def __init__(self, coordinator: AceCoordinator, name: str) -> None:
        super().__init__(coordinator, f"logic_{name}")
        self._key = name
        self._attr_name, self._attr_icon = SWITCHES[name]

    @property
    def available(self) -> bool:
        return super().available and self._key in (self.ace.get("logic") or {})

    @property
    def is_on(self) -> bool | None:
        value = (self.ace.get("logic") or {}).get(self._key)
        return None if value is None else bool(value)

    async def _set(self, enabled: bool) -> None:
        try:
            gcode = rules.build_set_logic(self.coordinator.view, self._key, enabled)
        except rules.CommandRefused as err:
            raise refused(err) from err
        await async_run_gcode(self.hass, self.coordinator, gcode)

    async def async_turn_on(self, **kwargs: Any) -> None:
        await self._set(True)

    async def async_turn_off(self, **kwargs: Any) -> None:
        await self._set(False)
