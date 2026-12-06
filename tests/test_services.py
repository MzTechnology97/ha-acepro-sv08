"""Actions through Home Assistant: lock rules, G-code sent, errors."""

from __future__ import annotations

import pytest

from custom_components.acepro_sv08.const import DOMAIN, EVENT_COMMAND_FAILED
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError, ServiceValidationError

from pytest_homeassistant_custom_component.common import async_capture_events

from .conftest import FakeClient, make_status


async def call(hass: HomeAssistant, service: str, data: dict | None = None):
    return await hass.services.async_call(DOMAIN, service, data or {}, blocking=True)


async def test_services_registered(hass: HomeAssistant, setup_integration) -> None:
    for name in ("load_slot", "unload", "dry_start", "dry_stop", "set_logic", "rfid_scan", "assign_slot", "set_slot", "clear_slot"):
        assert hass.services.has_service(DOMAIN, name)


async def test_refused_while_offline(hass: HomeAssistant, setup_integration: FakeClient) -> None:
    with pytest.raises(ServiceValidationError) as err:
        await call(hass, "dry_stop")
    assert err.value.translation_key == "not_connected"
    assert setup_integration.gcodes == []


@pytest.mark.parametrize("state", ["printing", "paused"])
async def test_load_unload_locked_while_printing(
    hass: HomeAssistant, online: FakeClient, state: str
) -> None:
    online.push(make_status(state), full=True)
    await hass.async_block_till_done()
    for service, data in (("load_slot", {"slot": 1}), ("unload", {})):
        with pytest.raises(ServiceValidationError) as err:
            await call(hass, service, data)
        assert err.value.translation_key == "printing"
    assert online.gcodes == []


async def test_load_and_unload_when_idle(hass: HomeAssistant, idle: FakeClient) -> None:
    await call(hass, "load_slot", {"slot": 2})
    await call(hass, "unload", {"wait": True})
    await hass.async_block_till_done()
    assert idle.gcodes == ["ACE_CHANGE_TOOL TOOL=1", "ACE_CHANGE_TOOL TOOL=-1"]


async def test_dryer_and_logic_during_print(hass: HomeAssistant, online: FakeClient) -> None:
    await call(hass, "dry_start", {"material": "abs"})
    await call(hass, "dry_stop")
    await call(hass, "set_logic", {"name": "auto_unload", "enabled": False})
    await hass.services.async_call(
        "switch", "turn_on", {"entity_id": "switch.ace_pro_spool_handoff"}, blocking=True
    )
    assert online.gcodes == [
        "ACE_DRY MATERIAL=ABS",
        "ACE_DRY_STOP",
        "ACE_SET_LOGIC NAME=auto_unload ENABLE=0",
        "ACE_SET_LOGIC NAME=spool_handoff ENABLE=1",
    ]


async def test_gcode_error_is_raised(hass: HomeAssistant, online: FakeClient) -> None:
    online.fail_with = "ACE_DRY: unknown MATERIAL"
    with pytest.raises(HomeAssistantError) as err:
        await call(hass, "dry_start", {"material": "PLA"})
    assert err.value.translation_key == "command_failed"


async def test_background_error_fires_event(hass: HomeAssistant, idle: FakeClient) -> None:
    events = async_capture_events(hass, EVENT_COMMAND_FAILED)
    idle.fail_with = "ACE: toolhead sensor did not trigger"
    await call(hass, "load_slot", {"slot": 1})  # returns before the tool change ends
    await hass.async_block_till_done()
    assert len(events) == 1
    assert events[0].data["command"] == "ACE_CHANGE_TOOL TOOL=0"


async def test_service_descriptions_load(hass: HomeAssistant, setup_integration) -> None:
    from homeassistant.helpers.service import async_get_all_descriptions

    descriptions = (await async_get_all_descriptions(hass))[DOMAIN]
    assert descriptions["set_logic"]["fields"]["name"]["selector"]["select"]["options"]
    assert "material" in descriptions["dry_start"]["fields"]


async def test_slot_editing_services(hass: HomeAssistant, online: FakeClient) -> None:
    online.push(make_status(external_spool={"tool": 4}), full=True)
    await hass.async_block_till_done()
    await call(hass, "assign_slot", {"slot": 1, "filament_id": "GEN-PLA", "color": "#112233"})
    await call(hass, "set_slot", {"slot": 5, "material": "tpu", "color": "#FF0000", "temp": 230})
    await call(hass, "clear_slot", {"slot": 2})
    assert online.gcodes == [
        'ACE_SLOT_ASSIGN T=0 ID="GEN-PLA" COLOR=112233',
        'ACE_SET_SLOT T=4 MATERIAL="TPU" COLOR="255,0,0" TEMP=230',
        "ACE_SET_SLOT T=1 EMPTY=1",
    ]
    with pytest.raises(ServiceValidationError) as err:
        await call(hass, "assign_slot", {"slot": 4, "filament_id": "GEN-PLA"})  # loaded, printing
    assert err.value.translation_key == "slot_in_print"


async def test_rfid_scan_service(hass: HomeAssistant, idle: FakeClient) -> None:
    status = make_status("standby")
    status["ace_instance_0"]["firmware_features"] = {"fa_rfid_scan_jobs": 1}
    idle.push(status, full=True)
    await hass.async_block_till_done()
    await call(hass, "rfid_scan")
    await call(hass, "rfid_scan", {"slot": 3})
    assert idle.gcodes == ["ACE_SCAN_RFID INSTANCE=0 ALL=1", "ACE_SCAN_RFID INSTANCE=0 SLOT=2"]
