"""Binary sensors: Moonraker link, blocked print start, tool change, filament sensors."""

from __future__ import annotations

from typing import Any

from homeassistant.components.binary_sensor import (
    BinarySensorDeviceClass,
    BinarySensorEntity,
)
from homeassistant.const import EntityCategory
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .coordinator import AceCoordinator
from .entity import AceEntity


async def async_setup_entry(
    hass: HomeAssistant, entry, async_add_entities: AddEntitiesCallback
) -> None:
    coordinator: AceCoordinator = entry.runtime_data
    async_add_entities(
        [
            ConnectedSensor(coordinator),
            PrintBlockedSensor(coordinator),
            ToolChangeSensor(coordinator),
            FilamentSensor(coordinator, "toolhead_sensor", "Toolhead filament"),
            FilamentSensor(coordinator, "rdm_sensor", "Splitter filament"),
        ]
    )


class ConnectedSensor(AceEntity, BinarySensorEntity):
    """Moonraker websocket up and Klippy ready."""

    _attr_name = "Connected"
    _attr_device_class = BinarySensorDeviceClass.CONNECTIVITY
    _attr_entity_category = EntityCategory.DIAGNOSTIC

    def __init__(self, coordinator: AceCoordinator) -> None:
        super().__init__(coordinator, "connected")

    @property
    def available(self) -> bool:
        return True

    @property
    def is_on(self) -> bool:
        return self.coordinator.connected and self.coordinator.klippy_ready


class PrintBlockedSensor(AceEntity, BinarySensorEntity):
    """On when the last print start was refused (print_mapping.ok is false)."""

    _attr_name = "Print start blocked"
    _attr_device_class = BinarySensorDeviceClass.PROBLEM

    def __init__(self, coordinator: AceCoordinator) -> None:
        super().__init__(coordinator, "print_blocked")

    def _mapping(self) -> dict[str, Any]:
        value = self.ace.get("print_mapping")
        return value if isinstance(value, dict) else {}

    @property
    def available(self) -> bool:
        return super().available and isinstance(self.ace.get("print_mapping"), dict)

    @property
    def is_on(self) -> bool:
        return self._mapping().get("ok") is False

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        mapping = self._mapping()
        blocked = [
            {"tool": row.get("tool"), "reason": row.get("reason")}
            for row in mapping.get("tools") or []
            if isinstance(row, dict) and row.get("source") == "blocked"
        ]
        return {
            "reason": mapping.get("error") or "",
            "filename": mapping.get("filename") or "",
            "blocked_tools": blocked,
        }


class ToolChangeSensor(AceEntity, BinarySensorEntity):
    _attr_name = "Tool change"
    _attr_device_class = BinarySensorDeviceClass.RUNNING
    _attr_icon = "mdi:swap-horizontal"

    def __init__(self, coordinator: AceCoordinator) -> None:
        super().__init__(coordinator, "toolchange")

    @property
    def is_on(self) -> bool:
        return bool(self.ace.get("toolchange_in_progress"))

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        target = self.ace.get("target_index")
        return {
            "phase": self.ace.get("toolchange_phase") or "",
            "target_tool": target if isinstance(target, int) and target >= 0 else None,
        }


class FilamentSensor(AceEntity, BinarySensorEntity):
    """ace.toolhead_sensor / ace.rdm_sensor; unavailable when not configured (None)."""

    _attr_icon = "mdi:printer-3d-nozzle-alert"

    def __init__(self, coordinator: AceCoordinator, key: str, name: str) -> None:
        super().__init__(coordinator, key)
        self._key = key
        self._attr_name = name

    @property
    def available(self) -> bool:
        return super().available and isinstance(self.ace.get(self._key), bool)

    @property
    def is_on(self) -> bool | None:
        value = self.ace.get(self._key)
        return value if isinstance(value, bool) else None
