# ACE Pro SV08 for Home Assistant

[Italiano](README.it.md)

Home Assistant integration for the Anycubic **ACE Pro** (OpenACE firmware) of a
**Sovol SV08** running Klipper and the [acepro-any-klipper](https://github.com/MzTechnology97/acepro-any-klipper)
driver (`sv08` branch). It connects to Moonraker over the websocket, receives every
change of `printer.objects.ace` and `ace_instance_0` as it happens, and bundles a
Lovelace card: the port of the Mainsail ACE panel (mainsail-acepro), served by the
integration and added to the dashboards on its own.

It is the twin of [ha-k2-openhost](https://github.com/MzTechnology97/ha-k2-openhost)
(the K2 CFS): same structure, same websocket, same Mainsail locks.

## Requirements

- The ACE driver loaded in Klipper (`printer.objects.ace` must have `ace_instances`).
  `ace.print_info`, `ace.print_mapping` and the `slot_pa` switch come with driver
  commit `8551655`: with an older driver the print mapping entities and that switch
  stay *unavailable*, everything else works.
- The `ACE_DRY` / `ACE_DRY_STOP` macros of `sv08_ace.cfg` for the dryer.
- Moonraker reachable from Home Assistant (port 7125 by default). Home Assistant's
  address must be in Moonraker's `[authorization] trusted_clients`, or enter a
  Moonraker API key in the setup.
- Home Assistant 2025.1 or newer (tests run on 2026.10).

## Installation

### HACS (custom repository)

1. In HACS, open the menu (⋮, top right) → **Custom repositories**.
2. Repository: `https://github.com/MzTechnology97/ha-acepro-sv08`, type **Integration** → **Add**.
3. Search for **ACE Pro SV08** in HACS → **Download**.
4. Restart Home Assistant.
5. **Settings → Devices & services → Add integration → ACE Pro SV08**, then enter
   the host and port of the SV08's Moonraker. The setup checks that Moonraker
   answers and that Klipper has the `ace` object.

### Manual

Copy `custom_components/acepro_sv08` to `/config/custom_components/`, restart Home
Assistant and add the integration as in step 5.

## Entities

One **ACE Pro** device. Slots are numbered 1-4 as on the panel: slot *n* is tool
T*(n-1)* (slot 4 = T3).

| Entity | Content |
| --- | --- |
| `sensor.ace_pro_slot_<n>_status` | Slot status (`ready`, `empty`, `feeding`, ...) |
| `sensor.ace_pro_slot_<n>_material` | Material; attributes `name`, `color_hex`, `filament_id`, `source`, `rfid`, `target_temp`, `loaded`, `feeding` |
| `sensor.ace_pro_slot_<n>_color` | Colour `#rrggbb` |
| `sensor.ace_pro_slot_<n>_name` | Filament profile name |
| `sensor.ace_pro_slot_<n>_remaining` | Filament left on the spool in % (driver `ac62d83`+, Klipper's estimate); attributes `remaining_m`, `total_m`, `remaining_g`, `length_source`, `calibrated` |
| `sensor.ace_pro_external_spool_status`, `..._material`, `..._color`, `..._name` | The external spool (driver `b3bae88`+), fed straight to the toolhead with the ACE off; `in_use` attribute on the material |
| `sensor.ace_pro_loaded_tool` | `T3` or `none`, with slot, material, colour and target tool |
| `binary_sensor.ace_pro_tool_change` | Tool change running, with its phase (`heat`, `cut`, ...) |
| `sensor.ace_pro_dryer` | Dryer status (`drying`, `stop`) with target temperature and duration |
| `sensor.ace_pro_dryer_remaining` | Drying minutes left |
| `sensor.ace_pro_dryer_temperature`, `..._heater_1_temperature`, `..._heater_2_temperature`, `..._box_1_temperature`, `..._box_2_temperature`, `..._mcu_temperature` | The `temperature_sensor ACE_*` objects |
| `sensor.ace_pro_tool_map` | `T0→T3`: tool in the file → tool that prints it |
| `sensor.ace_pro_print_mapping` | `ok` / `blocked` (driver 8551655+), with the slot of each tool (1-4), `source`, `reason`, `color_differs` |
| `binary_sensor.ace_pro_print_start_blocked` | On when the last print start was refused; `reason` attribute |
| `binary_sensor.ace_pro_toolhead_filament`, `..._splitter_filament` | Filament sensors |
| `sensor.ace_pro_connection` | Klipper ↔ ACE serial link (`connected`, ...) with firmware (diagnostic) |
| `binary_sensor.ace_pro_connected` | Moonraker connected and Klippy ready (diagnostic) |
| `switch.ace_pro_spool_handoff`, `..._pause_on_filament_stall`, `..._prefer_loaded_identical_spool`, `..._unload_after_print`, `..._ace_idle_while_unloading`, `..._spool_pressure_advance` | The `ACE_SET_LOGIC` driver behaviours |

## Actions

| Action | G-code | Locks |
| --- | --- | --- |
| `acepro_sv08.load_slot` (`slot`: 1-4) | `ACE_CHANGE_TOOL TOOL=n-1` | Refused while printing or paused, during a tool change, with the ACE off or disconnected, for an empty or already loaded slot |
| `acepro_sv08.unload` | `ACE_CHANGE_TOOL TOOL=-1` | As above, and with no tool loaded |
| `acepro_sv08.dry_start` (`material`: PLA, PETG, ABS, ASA, TPU, PA) | `ACE_DRY MATERIAL=...` | ACE connected |
| `acepro_sv08.dry_stop` | `ACE_DRY_STOP` | ACE connected |
| `acepro_sv08.set_logic` (`name`, `enabled`) | `ACE_SET_LOGIC NAME= ENABLE=` | The behaviour must exist in the installed driver |
| `acepro_sv08.rfid_scan` (`slot`: 1-4, empty = all) | `ACE_SCAN_RFID INSTANCE=0 SLOT=` / `ALL=1` | OpenACE scan jobs (`fa_rfid_scan_jobs`); refused while printing or during a tool change, and on an empty slot |
| `acepro_sv08.assign_slot` (`slot`: 1-5, `filament_id`, `color`) | `ACE_SLOT_ASSIGN T= ID= COLOR=` | A library profile with this spool's colour; slot 5 is the external spool |
| `acepro_sv08.set_slot` (`slot`: 1-5, `material`, `color`, `temp`, `preset`) | `ACE_SET_SLOT T= MATERIAL= COLOR= TEMP=` | A manual profile |
| `acepro_sv08.clear_slot` (`slot`: 1-5) | `ACE_SET_SLOT T= EMPTY=1` | Not on the loaded slot |

While printing, the slot editing actions refuse the loaded slot (and the external spool when the ACE is off), as K2-OpenHost does.

Loading and unloading take minutes: the action returns once Moonraker has the
command (`wait: true` waits for the end) and a failure arrives as the
`acepro_sv08_command_failed` event.

## Card

The integration serves `/acepro_sv08/acepro-sv08-card.js` and adds it to the
dashboard resources on its own. Add it from the card picker (**ACE Pro SV08**) or in YAML:

```yaml
type: custom:acepro-sv08-card
# all optional:
entry_id: 01J...   # only with more than one printer
title: ACE Pro
confirm: true      # ask before load, unload and dryer stop
```

From the top: status row (connection · activity, loaded tool, Toolhead and Splitter
sensors, runout swap, tool map, *Start blocked* with the reason), tool change
progress, the ACE unit with slot tiles numbered 1-4 (the spool turns while the ACE
feeds it, the filament left is in its hub, load/unload buttons), the external spool, the dryer (presets, the one suggested for the loaded
spools is filled; *Stop* while drying), the print mapping and the runout groups. The
cog opens the driver behaviours. Above the tiles, the K2-OpenHost filament path shows ACE slot, splitter sensor,
toolhead sensor and printhead (loaded tool, hotend temperature), animated during a tool change. The header's RFID button reads every tag; each tile has a pencil that opens the
slot filament dialog (library profile with brand/material filters and search, or a manual profile; mark empty;
reread RFID) and a button that rereads its tag. The library is read on demand (`acepro_sv08/library`). Labels follow Home Assistant's language (Italian or
English).

## Tests

Home Assistant does not run on Windows; run the tests on Linux or WSL:

```bash
python3 -m venv .venv && .venv/bin/pip install pytest-homeassistant-custom-component
.venv/bin/python -m pytest
```

`tests/fixtures/moonraker_status.json` is a real reading of the SV08 during a print
(only the G-code file name is replaced).

## License

GPL-3.0-or-later (see [LICENSE](LICENSE)). The card is derived from the ACE panel of
mainsail-acepro (GPL-3.0). It uses Material Design Icons paths by Pictogrammers
(Apache-2.0).
