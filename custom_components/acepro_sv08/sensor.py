"""Sensors: slots, spool remaining, external spool, loaded tool, dryer,
temperatures, tool map, print mapping."""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

from homeassistant.components.sensor import (
    SensorDeviceClass,
    SensorEntity,
    SensorStateClass,
)
from homeassistant.const import PERCENTAGE, EntityCategory, UnitOfTemperature, UnitOfTime
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from .const import SLOTS, TEMPERATURE_SENSORS
from .coordinator import AceCoordinator, rgb_hex
from .entity import AceEntity

TEMPERATURE_NAMES = {
    "dryer": "Dryer temperature",
    "heater_1": "Heater 1 temperature",
    "heater_2": "Heater 2 temperature",
    "box_1": "Box 1 temperature",
    "box_2": "Box 2 temperature",
    "mcu": "MCU temperature",
}


def slot_name(slot: dict[str, Any]) -> str | None:
    """Profile name as the panel shows it (name, else the Orca preset name)."""
    return (slot.get("name") or slot.get("custom_name") or "").strip() or None


def slot_attributes(slot: dict[str, Any] | None, unit: dict[str, Any], current: Any) -> dict[str, Any]:
    slot = slot or {}
    index = slot.get("index")
    return {
        "slot": None if index is None else index + 1,
        "tool": index,
        "status": slot.get("status"),
        "material": slot.get("material") or "",
        "name": slot_name(slot) or "",
        "color_hex": rgb_hex(slot.get("color")),
        "filament_id": slot.get("filament_id") or "",
        "source": slot.get("source") or "",
        "rfid": bool(slot.get("rfid")),
        "target_temp": slot.get("temp") or None,
        "loaded": index is not None and current == index,
        "feeding": index is not None and unit.get("feed_assist_slot") == index,
    }


def external_spool(ace: dict[str, Any]) -> dict[str, Any] | None:
    """ace.external_spool (driver b3bae88+), "empty" when unset; None on older drivers."""
    ext = ace.get("external_spool")
    if not isinstance(ext, dict) or not isinstance(ext.get("tool"), int):
        return None
    return {**ext, "status": ext.get("status") or "empty"}


def dryer_remaining_min(dryer: dict[str, Any]) -> int:
    """remain_time is in seconds (OpenACE / driver); 0 when not drying."""
    if str(dryer.get("status") or "").lower() != "drying":
        return 0
    remain = dryer.get("remain_time")
    return round(remain / 60) if isinstance(remain, (int, float)) and remain > 0 else 0


def tool_map_text(ace: dict[str, Any]) -> str:
    """"T0→T3, T1→T2" (tool in the file -> tool that prints it), "none" if empty."""
    items = sorted((int(k), v) for k, v in (ace.get("tool_map") or {}).items())
    return ", ".join(f"T{src}→T{dst}" for src, dst in items) or "none"


async def async_setup_entry(
    hass: HomeAssistant, entry, async_add_entities: AddEntitiesCallback
) -> None:
    coordinator: AceCoordinator = entry.runtime_data
    entities: list[SensorEntity] = [
        LoadedToolSensor(coordinator),
        DryerSensor(coordinator),
        DryerRemainingSensor(coordinator),
        ToolMapSensor(coordinator),
        PrintMappingSensor(coordinator),
        ConnectionSensor(coordinator),
    ]
    entities += [TemperatureSensor(coordinator, obj, key) for obj, key in TEMPERATURE_SENSORS.items()]
    for number in range(1, SLOTS + 1):
        entities += [SlotSensor(coordinator, number, field) for field in SLOT_FIELDS]
        entities.append(SlotRemainingSensor(coordinator, number))
    entities += [ExternalSpoolSensor(coordinator, field) for field in SLOT_FIELDS]
    async_add_entities(entities)


# --------------------------------------------------------------------- slots

# field -> (name suffix, icon, value of the slot; empty slots read None
# except for the status)
SLOT_FIELDS: dict[str, tuple[str, str, Callable[[dict[str, Any]], Any]]] = {
    "status": ("status", "mdi:information-outline", lambda s: s.get("status")),
    "material": ("material", "mdi:printer-3d-nozzle", lambda s: s.get("material") or None),
    "color": ("color", "mdi:palette", lambda s: rgb_hex(s.get("color"))),
    "name": ("name", "mdi:label-outline", slot_name),
}


class SlotSensor(AceEntity, SensorEntity):
    def __init__(self, coordinator: AceCoordinator, number: int, field: str) -> None:
        super().__init__(coordinator, f"slot{number}_{field}")
        self._index = number - 1
        suffix, self._attr_icon, self._value = SLOT_FIELDS[field]
        self._field = field
        self._attr_name = f"Slot {number} {suffix}"

    def _slot(self) -> dict[str, Any] | None:
        return self.coordinator.slot(self._index)

    @property
    def available(self) -> bool:
        return super().available and self._slot() is not None

    @property
    def native_value(self) -> Any:
        slot = self._slot() or {}
        if self._field != "status" and slot.get("status") == "empty":
            return None
        return self._value(slot)

    @property
    def extra_state_attributes(self) -> dict[str, Any] | None:
        if self._field != "material":
            return None
        return slot_attributes(self._slot(), self.unit, self.ace.get("current_index"))


class SlotRemainingSensor(AceEntity, SensorEntity):
    """ace.spool_remaining (driver ac62d83+): Klipper's estimate of the filament
    left on the spool, keyed by tool (= slot index with one ACE)."""

    _attr_icon = "mdi:circle-slice-5"
    _attr_native_unit_of_measurement = PERCENTAGE
    _attr_state_class = SensorStateClass.MEASUREMENT

    def __init__(self, coordinator: AceCoordinator, number: int) -> None:
        super().__init__(coordinator, f"slot{number}_remaining")
        self._index = number - 1
        self._attr_name = f"Slot {number} remaining"

    def _entry(self) -> dict[str, Any] | None:
        slot = self.coordinator.slot(self._index)
        if not slot or slot.get("status") == "empty":
            return None
        entry = (self.ace.get("spool_remaining") or {}).get(str(self._index))
        return entry if isinstance(entry, dict) else None

    @property
    def available(self) -> bool:
        return super().available and isinstance(self.ace.get("spool_remaining"), dict)

    @property
    def native_value(self) -> float | None:
        return (self._entry() or {}).get("percent")

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        entry = self._entry() or {}
        keys = ("remaining_m", "total_m", "remaining_g", "length_source", "source", "calibrated")
        return {key: entry.get(key) for key in keys}


class ExternalSpoolSensor(SlotSensor):
    """The external spool, fed straight to the toolhead with the ACE off."""

    def __init__(self, coordinator: AceCoordinator, field: str) -> None:
        AceEntity.__init__(self, coordinator, f"external_{field}")
        suffix, self._attr_icon, self._value = SLOT_FIELDS[field]
        self._field = field
        self._attr_name = f"External spool {suffix}"

    def _slot(self) -> dict[str, Any] | None:
        return external_spool(self.ace)

    @property
    def extra_state_attributes(self) -> dict[str, Any] | None:
        if self._field != "material":
            return None
        ext = self._slot() or {}
        return {
            "tool": ext.get("tool"),
            "status": ext.get("status"),
            "material": ext.get("material") or "",
            "name": slot_name(ext) or "",
            "brand": ext.get("brand") or "",
            "color_hex": rgb_hex(ext.get("color")),
            "filament_id": ext.get("filament_id") or "",
            "source": ext.get("source") or "",
            "target_temp": ext.get("temp") or None,
            "in_use": not self.coordinator.enabled and ext.get("status") != "empty",
        }


# ---------------------------------------------------------------------- hub


class LoadedToolSensor(AceEntity, SensorEntity):
    _attr_name = "Loaded tool"
    _attr_icon = "mdi:debug-step-into"

    def __init__(self, coordinator: AceCoordinator) -> None:
        super().__init__(coordinator, "loaded_tool")

    def _tool(self) -> int:
        value = self.ace.get("current_index")
        return value if isinstance(value, int) else -1

    @property
    def native_value(self) -> str:
        tool = self._tool()
        return f"T{tool}" if tool >= 0 else "none"

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        tool = self._tool()
        attrs = slot_attributes(self.coordinator.slot(tool), self.unit, tool) if tool >= 0 else {}
        target = self.ace.get("target_index")
        return {
            "tool": tool if tool >= 0 else None,
            "slot": tool + 1 if tool >= 0 else None,
            "material": attrs.get("material", ""),
            "name": attrs.get("name", ""),
            "color_hex": attrs.get("color_hex"),
            "target_tool": target if isinstance(target, int) and target >= 0 else None,
        }


class DryerSensor(AceEntity, SensorEntity):
    """Dryer status as the ACE reports it (drying, stop, ...)."""

    _attr_name = "Dryer"
    _attr_icon = "mdi:fan"

    def __init__(self, coordinator: AceCoordinator) -> None:
        super().__init__(coordinator, "dryer")

    def _dryer(self) -> dict[str, Any]:
        return self.unit.get("dryer_status") or {}

    @property
    def available(self) -> bool:
        return super().available and bool(self._dryer())

    @property
    def native_value(self) -> str | None:
        return self._dryer().get("status") or None

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        dryer = self._dryer()
        return {
            "target_temp": dryer.get("target_temp"),
            "duration_min": dryer.get("duration"),
            "remaining_min": dryer_remaining_min(dryer),
            "max_temp": self.unit.get("max_dryer_temperature"),
        }


class DryerRemainingSensor(AceEntity, SensorEntity):
    _attr_name = "Dryer remaining"
    _attr_icon = "mdi:timer-sand"
    _attr_device_class = SensorDeviceClass.DURATION
    _attr_native_unit_of_measurement = UnitOfTime.MINUTES

    def __init__(self, coordinator: AceCoordinator) -> None:
        super().__init__(coordinator, "dryer_remaining")

    @property
    def available(self) -> bool:
        return super().available and bool(self.unit.get("dryer_status"))

    @property
    def native_value(self) -> int:
        return dryer_remaining_min(self.unit.get("dryer_status") or {})


class TemperatureSensor(AceEntity, SensorEntity):
    _attr_device_class = SensorDeviceClass.TEMPERATURE
    _attr_native_unit_of_measurement = UnitOfTemperature.CELSIUS
    _attr_state_class = SensorStateClass.MEASUREMENT

    def __init__(self, coordinator: AceCoordinator, obj: str, key: str) -> None:
        super().__init__(coordinator, f"temp_{key}")
        self._obj = obj
        self._attr_name = TEMPERATURE_NAMES[key]

    @property
    def available(self) -> bool:
        return super().available and self.coordinator.temperature(self._obj) is not None

    @property
    def native_value(self) -> float | None:
        return self.coordinator.temperature(self._obj)


class ToolMapSensor(AceEntity, SensorEntity):
    """The tool map: which ACE tool prints each tool of the file."""

    _attr_name = "Tool map"
    _attr_icon = "mdi:transit-connection-variant"

    def __init__(self, coordinator: AceCoordinator) -> None:
        super().__init__(coordinator, "tool_map")

    @property
    def native_value(self) -> str:
        return tool_map_text(self.ace)

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        return {
            "map": {str(k): v for k, v in (self.ace.get("tool_map") or {}).items()},
            "file": self.ace.get("tool_map_file") or "",
            "active": bool(self.ace.get("tool_map_active")),
        }


class PrintMappingSensor(AceEntity, SensorEntity):
    """ace.print_mapping: the slot each tool got at print start, ok or blocked.

    Unavailable on drivers before 8551655 (print_mapping is None); unknown
    until a print start has made the choice.
    """

    _attr_name = "Print mapping"
    _attr_icon = "mdi:map-marker-path"
    _attr_device_class = SensorDeviceClass.ENUM
    _attr_options = ["ok", "blocked"]

    def __init__(self, coordinator: AceCoordinator) -> None:
        super().__init__(coordinator, "print_mapping")

    def _mapping(self) -> dict[str, Any]:
        value = self.ace.get("print_mapping")
        return value if isinstance(value, dict) else {}

    @property
    def available(self) -> bool:
        return super().available and isinstance(self.ace.get("print_mapping"), dict)

    @property
    def native_value(self) -> str | None:
        ok = self._mapping().get("ok")
        if ok is None:
            return None
        return "ok" if ok else "blocked"

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        mapping = self._mapping()
        tools = [
            {**row, "slot": row["slot"] + 1 if isinstance(row.get("slot"), int) else None}
            for row in mapping.get("tools") or []
            if isinstance(row, dict)
        ]
        return {
            "filename": mapping.get("filename") or "",
            "error": mapping.get("error") or "",
            "has_slicer_data": mapping.get("has_slicer_data"),
            "tools": tools,
        }


class ConnectionSensor(AceEntity, SensorEntity):
    """ace_instance_0.connection_state: the serial link between Klipper and the ACE."""

    _attr_name = "Connection"
    _attr_icon = "mdi:usb"
    _attr_entity_category = EntityCategory.DIAGNOSTIC

    def __init__(self, coordinator: AceCoordinator) -> None:
        super().__init__(coordinator, "connection")

    @property
    def native_value(self) -> str | None:
        return self.unit.get("connection_state")

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        return {key: self.unit.get(key) for key in ("status", "model", "firmware", "usb_port")}
