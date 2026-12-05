"""Base entity: every entity sits on one "ACE Pro" device per printer."""

from __future__ import annotations

from typing import Any

from homeassistant.helpers.device_registry import DeviceInfo
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import DOMAIN
from .coordinator import AceCoordinator

DEVICE_NAME = "ACE Pro"


class AceEntity(CoordinatorEntity[AceCoordinator]):
    """Device and entity names give entity IDs like sensor.ace_pro_slot_1_material."""

    _attr_has_entity_name = True

    def __init__(self, coordinator: AceCoordinator, key: str) -> None:
        super().__init__(coordinator)
        entry_id = coordinator.config_entry.entry_id
        self._attr_unique_id = f"{entry_id}_{key}"
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, entry_id)},
            name=DEVICE_NAME,
            manufacturer="Anycubic",
            model="ACE Pro (OpenACE) on Sovol SV08",
        )

    @property
    def available(self) -> bool:
        return self.coordinator.available

    @property
    def ace(self) -> dict[str, Any]:
        return self.coordinator.ace or {}

    @property
    def unit(self) -> dict[str, Any]:
        return self.coordinator.unit or {}
