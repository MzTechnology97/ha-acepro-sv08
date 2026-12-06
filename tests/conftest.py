"""Fixtures: a fake Moonraker client fed with a real snapshot of the SV08.

fixtures/moonraker_status.json is the subscription of const.SUBSCRIBE_OBJECTS
read from the printer on 2026-12-05 during a print (driver before 8551655:
print_info and print_mapping are None, logic has no slot_pa); only the G-code
file name is replaced. extruder was read on 2026-12-06 with the printer idle.
"""

from __future__ import annotations

import copy
import json
from pathlib import Path
from typing import Any
from unittest.mock import patch

import pytest
from pytest_homeassistant_custom_component.common import MockConfigEntry

from custom_components.acepro_sv08.const import CONF_API_KEY, DOMAIN
from custom_components.acepro_sv08.moonraker import MoonrakerRpcError
from homeassistant.const import CONF_HOST, CONF_PORT
from homeassistant.core import HomeAssistant

REAL_STATUS = json.loads((Path(__file__).parent / "fixtures" / "moonraker_status.json").read_text("utf-8"))


@pytest.fixture(autouse=True)
def auto_enable_custom_integrations(enable_custom_integrations):
    """Load custom_components/ in every test."""
    return


@pytest.fixture(autouse=True)
def no_frontend():
    """The card registration has its own test; skip it elsewhere."""
    with patch("custom_components.acepro_sv08.async_register_frontend"):
        yield


def make_status(print_state: str | None = None, **ace_fields: Any) -> dict[str, Any]:
    """The real snapshot, optionally with another print state and ace fields."""
    status = copy.deepcopy(REAL_STATUS)
    if print_state is not None:
        status["print_stats"]["state"] = print_state
    status["ace"].update(ace_fields)
    return status


# ace.spool_remaining read from the SV08 on 2026-12-06 (driver 518b1c7), keyed by tool.
REAL_REMAINING = {
    "0": {"total_m": 330.0, "remaining_m": 330.0, "remaining_g": 985, "percent": 100.0,
          "length_source": "tag", "source": "klipper", "calibrated": ""},
    "1": {"total_m": 320.0, "remaining_m": 320.0, "remaining_g": 1000, "percent": 100.0,
          "length_source": "material", "source": "klipper", "calibrated": ""},
    "2": {"total_m": 325.0, "remaining_m": 325.0, "remaining_g": 994, "percent": 100.0,
          "length_source": "tag", "source": "klipper", "calibrated": ""},
    "3": {"total_m": 327.0, "remaining_m": 327.0, "remaining_g": 1000, "percent": 100.0,
          "length_source": "material", "source": "klipper", "calibrated": ""},
}

# ace.external_spool as ACE_SET_SLOT T=4 sets it (commands.cmd_ACE_SET_SLOT).
EXTERNAL_SPOOL = {"tool": 4, "status": "ready", "material": "TPU", "temp": 230,
                  "color": [255, 0, 0], "custom_name": "Generic TPU", "source": "manual"}


# print_mapping of driver 8551655 for a refused start (print_tools.plan rows).
BLOCKED_MAPPING = {
    "filename": "example_PETG.gcode",
    "ok": False,
    "error": "ACE: no ready slot with the right material (T0 needs ASA). Load the right spool, then start again",
    "has_slicer_data": True,
    "tools": [
        {"tool": 0, "material": "ASA", "name": "Generic ASA", "color": "#FF0000", "slot": 0,
         "slot_material": "PLA", "slot_color": "#F7E6DE", "source": "blocked",
         "reason": "T0 needs ASA", "color_differs": True},
        {"tool": 1, "material": "PETG", "name": "", "color": "#000000", "slot": 3,
         "slot_material": "PETG", "slot_color": "#000000", "source": "auto",
         "reason": None, "color_differs": False},
    ],
}


class FakeClient:
    """Stands in for MoonrakerClient; tests push status through the callbacks."""

    instances: list[FakeClient] = []

    def __init__(self, session, host, port, api_key, on_status, on_state) -> None:
        self.host, self.port, self.api_key = host, port, api_key
        self.on_status = on_status
        self.on_state = on_state
        self.gcodes: list[str] = []
        self.fail_with: str | None = None
        self.connected = False
        self.klippy_ready = False
        FakeClient.instances.append(self)

    def start(self, create_task=None) -> None:
        self.started = True

    async def stop(self) -> None:
        self.stopped = True

    async def gcode(self, script: str, timeout=None) -> None:
        if self.fail_with:
            raise MoonrakerRpcError(self.fail_with)
        self.gcodes.append(script)

    def push(self, status: dict[str, Any], full: bool = False) -> None:
        self.on_status(status, full)

    def go_online(self, status: dict[str, Any] | None = None) -> None:
        self.connected = self.klippy_ready = True
        self.on_state(True, True)
        self.on_status(status if status is not None else make_status(), True)


@pytest.fixture
def config_entry() -> MockConfigEntry:
    return MockConfigEntry(
        domain=DOMAIN,
        title="ACE Pro (10.10.1.22)",
        unique_id="10.10.1.22:7125",
        data={CONF_HOST: "10.10.1.22", CONF_PORT: 7125, CONF_API_KEY: ""},
    )


@pytest.fixture
async def setup_integration(hass: HomeAssistant, config_entry: MockConfigEntry):
    """Set up the entry with a FakeClient; returns the client (still offline)."""
    FakeClient.instances.clear()
    config_entry.add_to_hass(hass)
    with patch("custom_components.acepro_sv08.MoonrakerClient", FakeClient):
        assert await hass.config_entries.async_setup(config_entry.entry_id)
        await hass.async_block_till_done()
    return FakeClient.instances[-1]


@pytest.fixture
async def online(hass: HomeAssistant, setup_integration: FakeClient) -> FakeClient:
    """Integration set up, connected and holding the real snapshot (printing)."""
    setup_integration.go_online()
    await hass.async_block_till_done()
    return setup_integration


@pytest.fixture
async def idle(hass: HomeAssistant, setup_integration: FakeClient) -> FakeClient:
    """As online, with the printer on standby."""
    setup_integration.go_online(make_status("standby"))
    await hass.async_block_till_done()
    return setup_integration
