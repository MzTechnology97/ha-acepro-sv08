"""Entity states from the real snapshot, and print_mapping on a newer driver."""

from __future__ import annotations

from homeassistant.const import STATE_OFF, STATE_ON, STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import HomeAssistant

from .conftest import BLOCKED_MAPPING, FakeClient, make_status


def state(hass: HomeAssistant, entity_id: str):
    st = hass.states.get(entity_id)
    assert st is not None, entity_id
    return st


async def test_unavailable_until_online(hass: HomeAssistant, setup_integration: FakeClient) -> None:
    assert state(hass, "sensor.ace_pro_slot_1_material").state == STATE_UNAVAILABLE
    assert state(hass, "binary_sensor.ace_pro_connected").state == STATE_OFF


async def test_slots(hass: HomeAssistant, online: FakeClient) -> None:
    assert state(hass, "sensor.ace_pro_slot_1_status").state == "ready"
    assert state(hass, "sensor.ace_pro_slot_1_material").state == "PLA"
    assert state(hass, "sensor.ace_pro_slot_1_color").state == "#f7e6de"
    assert state(hass, "sensor.ace_pro_slot_1_name").state == "Bambu PLA Basic"
    slot4 = state(hass, "sensor.ace_pro_slot_4_material")
    assert slot4.state == "PETG"
    assert slot4.attributes["slot"] == 4
    assert slot4.attributes["tool"] == 3
    assert slot4.attributes["name"] == "CC3D PBT Pro"
    assert slot4.attributes["loaded"] is True
    assert slot4.attributes["feeding"] is True
    assert state(hass, "sensor.ace_pro_slot_2_material").attributes["source"] == "library"


async def test_empty_slot(hass: HomeAssistant, online: FakeClient) -> None:
    status = make_status()
    status["ace_instance_0"]["slots"][1]["status"] = "empty"
    online.push(status, full=True)
    await hass.async_block_till_done()
    assert state(hass, "sensor.ace_pro_slot_2_status").state == "empty"
    assert state(hass, "sensor.ace_pro_slot_2_material").state == STATE_UNKNOWN
    assert state(hass, "sensor.ace_pro_slot_2_color").state == STATE_UNKNOWN


async def test_hub(hass: HomeAssistant, online: FakeClient) -> None:
    loaded = state(hass, "sensor.ace_pro_loaded_tool")
    assert loaded.state == "T3"
    assert loaded.attributes["slot"] == 4
    assert loaded.attributes["color_hex"] == "#000000"
    dryer = state(hass, "sensor.ace_pro_dryer")
    assert dryer.state == "drying"
    assert dryer.attributes["target_temp"] == 45
    remaining = int(state(hass, "sensor.ace_pro_dryer_remaining").state)
    assert 0 < remaining <= 720  # remain_time seconds -> minutes, within the 720 min run
    assert float(state(hass, "sensor.ace_pro_dryer_temperature").state) > 0
    assert state(hass, "sensor.ace_pro_mcu_temperature").state != STATE_UNAVAILABLE
    assert state(hass, "sensor.ace_pro_tool_map").state == "T0→T3"
    assert state(hass, "sensor.ace_pro_connection").state == "connected"
    assert state(hass, "binary_sensor.ace_pro_connected").state == STATE_ON
    assert state(hass, "binary_sensor.ace_pro_toolhead_filament").state == STATE_ON
    assert state(hass, "binary_sensor.ace_pro_tool_change").state == STATE_OFF


async def test_old_driver_without_print_mapping(hass: HomeAssistant, online: FakeClient) -> None:
    """Before 8551655 print_mapping is None and logic has no slot_pa."""
    assert state(hass, "sensor.ace_pro_print_mapping").state == STATE_UNAVAILABLE
    assert state(hass, "binary_sensor.ace_pro_print_start_blocked").state == STATE_UNAVAILABLE
    assert state(hass, "switch.ace_pro_spool_pressure_advance").state == STATE_UNAVAILABLE
    assert state(hass, "switch.ace_pro_pause_on_filament_stall").state == STATE_ON


async def test_new_driver_blocked_start(hass: HomeAssistant, online: FakeClient) -> None:
    status = make_status(print_mapping={}, print_info={})
    status["ace"]["logic"]["slot_pa"] = False
    online.push(status, full=True)
    await hass.async_block_till_done()
    assert state(hass, "sensor.ace_pro_print_mapping").state == STATE_UNKNOWN
    assert state(hass, "binary_sensor.ace_pro_print_start_blocked").state == STATE_OFF
    assert state(hass, "switch.ace_pro_spool_pressure_advance").state == STATE_OFF

    online.push(make_status(print_mapping=BLOCKED_MAPPING), full=True)
    await hass.async_block_till_done()
    mapping = state(hass, "sensor.ace_pro_print_mapping")
    assert mapping.state == "blocked"
    assert mapping.attributes["tools"][0]["slot"] == 1  # slot shown 1-4
    assert mapping.attributes["tools"][1]["source"] == "auto"
    blocked = state(hass, "binary_sensor.ace_pro_print_start_blocked")
    assert blocked.state == STATE_ON
    assert blocked.attributes["reason"].startswith("ACE: no ready slot")
    assert blocked.attributes["blocked_tools"] == [{"tool": 0, "reason": "T0 needs ASA"}]
