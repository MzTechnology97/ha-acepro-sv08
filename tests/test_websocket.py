"""Websocket commands used by the card."""

from __future__ import annotations

from custom_components.acepro_sv08.const import DOMAIN
from homeassistant.core import HomeAssistant

from .conftest import FakeClient


async def test_subscribe_pushes_live_data(
    hass: HomeAssistant, hass_ws_client, online: FakeClient, config_entry
) -> None:
    client = await hass_ws_client(hass)
    await client.send_json({"id": 1, "type": f"{DOMAIN}/subscribe"})
    msg = await client.receive_json()
    assert msg["success"]
    payload = (await client.receive_json())["event"]
    assert payload["entry_id"] == config_entry.entry_id
    assert payload["connected"] is True
    assert payload["print_state"] == "printing"
    assert payload["enabled"] is True
    assert payload["ace"]["current_index"] == 3
    assert payload["unit"]["slots"][3]["name"] == "CC3D PBT Pro"
    assert payload["temperatures"]["dryer"] > 0
    assert payload["extruder"] == {"temperature": 22.62, "target": 0.0}
    assert "filaments" not in payload["ace"]

    online.push({"ace": {"toolchange_in_progress": True}}, full=False)
    online.push({}, full=True)  # flush now instead of waiting for the throttle
    msg = await client.receive_json()
    assert msg["event"]["ace"]["toolchange_in_progress"] is True

    online.on_state(False, False)
    msg = await client.receive_json()
    assert msg["event"]["connected"] is False
    assert msg["event"]["ace"] is None


async def test_entries_and_unknown_entry(
    hass: HomeAssistant, hass_ws_client, online: FakeClient, config_entry
) -> None:
    client = await hass_ws_client(hass)
    await client.send_json({"id": 1, "type": f"{DOMAIN}/entries"})
    msg = await client.receive_json()
    assert msg["result"] == [
        {"entry_id": config_entry.entry_id, "title": config_entry.title, "connected": True}
    ]
    await client.send_json({"id": 2, "type": f"{DOMAIN}/subscribe", "entry_id": "nope"})
    msg = await client.receive_json()
    assert not msg["success"]
    assert msg["error"]["code"] == "not_found"


async def test_library(hass: HomeAssistant, hass_ws_client, online: FakeClient) -> None:
    calls = []

    async def query(objects):
        calls.append(objects)
        return {"ace": {"filaments": {
            "GEN-PLA": {"id": "GEN-PLA", "name": "Generic PLA", "material": "PLA", "source": "system"},
            "MY-PETG": {"id": "MY-PETG", "name": "My PETG", "material": "PETG", "source": "user"},
        }}}

    online.query = query
    client = await hass_ws_client(hass)
    await client.send_json({"id": 1, "type": f"{DOMAIN}/library"})
    msg = await client.receive_json()
    assert msg["success"]
    assert [f["id"] for f in msg["result"]["filaments"]] == ["MY-PETG", "GEN-PLA"]  # user profiles first
    assert msg["result"]["filaments"][1]["system"] is True
    await client.send_json({"id": 2, "type": f"{DOMAIN}/library"})
    await client.receive_json()
    assert calls == [{"ace": ["filaments"]}]  # cached
