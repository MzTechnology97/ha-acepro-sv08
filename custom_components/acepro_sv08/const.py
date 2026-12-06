"""Constants for the ACE Pro SV08 integration."""

from __future__ import annotations

DOMAIN = "acepro_sv08"

CONF_API_KEY = "api_key"
DEFAULT_PORT = 7125

# Moonraker objects the integration subscribes to.
OBJ_ACE = "ace"
# shortcut: one ACE unit (ace_instance_0, tools T0-T3); a second unit needs
# ace_instance_1 subscribed and its own device.
OBJ_UNIT = "ace_instance_0"
OBJ_PRINT_STATS = "print_stats"
OBJ_ENABLE_PIN = "output_pin ACE_Pro"
OBJ_EXTRUDER = "extruder"  # hotend temperature for the card's filament path

# The temperature sensors of sv08_ace.cfg: object name -> sensor key.
TEMPERATURE_SENSORS: dict[str, str] = {
    "temperature_sensor ACE_Pro_Dryer": "dryer",
    "temperature_sensor ACE_Heater_1": "heater_1",
    "temperature_sensor ACE_Heater_2": "heater_2",
    "temperature_sensor ACE_Box_1": "box_1",
    "temperature_sensor ACE_Box_2": "box_2",
    "temperature_sensor ACE_MCU": "mcu",
}

# ace fields followed live. "filaments" (~44 kB library) and "orca_presets"
# (~27 kB) are left out on purpose. print_info, print_mapping and logic.slot_pa
# come with driver 8551655, external_spool with b3bae88, spool_remaining with
# ac62d83: Klipper answers None for a field it does not have.
ACE_FIELDS = [
    "ace_instances",
    "ace_pro_enabled",
    "current_index",
    "target_index",
    "toolchange_in_progress",
    "toolchange_phase",
    "lanes",
    "tool_map",
    "tool_map_file",
    "tool_map_active",
    "print_info",
    "print_mapping",
    "external_spool",
    "spool_remaining",
    "runout",
    "runout_groups",
    "runout_order",
    "logic",
    "endless_spool_enabled",
    "endless_spool_match_mode",
    "stats",
    "toolhead_sensor",
    "rdm_sensor",
]

UNIT_FIELDS = [
    "status",
    "slots",
    "dryer_status",
    "temp",
    "feed_assist_slot",
    "connection_state",
    "firmware",
    "model",
    "max_dryer_temperature",
    "usb_port",
    "firmware_features",
    "rfid_job",
]

SUBSCRIBE_OBJECTS: dict[str, list[str] | None] = {
    OBJ_ACE: ACE_FIELDS,
    OBJ_UNIT: UNIT_FIELDS,
    OBJ_PRINT_STATS: ["state", "filename"],
    OBJ_ENABLE_PIN: ["value"],
    OBJ_EXTRUDER: ["temperature", "target"],
    **{name: ["temperature"] for name in TEMPERATURE_SENSORS},
}

SLOTS = 4

# Driver behaviours of ACE_SET_LOGIC (manager.LOGIC_SWITCHES), in panel order.
LOGIC_SWITCHES = (
    "spool_handoff",
    "stall_pause",
    "prefer_loaded",
    "auto_unload",
    "orbiter_first",
    "slot_pa",
)

# Presets of the ACE_DRY macro (sv08_ace.cfg) and of the Mainsail dryer.
DRY_MATERIALS = ("PLA", "PETG", "ABS", "ASA", "TPU", "PA")

# print_stats states that lock loading and unloading, as in Mainsail.
PRINTING_STATES = ("printing", "paused")

# Seconds between two pushes of live data to Home Assistant; Klipper sends
# status updates every 250 ms while something changes.
UPDATE_THROTTLE = 1.0

EVENT_COMMAND_FAILED = f"{DOMAIN}_command_failed"

FRONTEND_URL_BASE = f"/{DOMAIN}"
CARD_FILENAME = "acepro-sv08-card.js"
