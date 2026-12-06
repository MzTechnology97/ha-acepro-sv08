"""Lock rules and G-code builders for the ACE actions.

The rules mirror what the Mainsail ACE panel (mainsail-acepro, mixins/ace.ts
aceCanMove / aceCanUnload) allows, so a Home Assistant action refuses what the
panel greys out. The driver re-checks its own limits too.

Slots are numbered 1-4 as in the panel; slot n is tool T(n-1). For the slot
editor, slot 5 is the external spool (tool T4, the tool after the last slot).

Pure Python, no Home Assistant import: services.py turns CommandRefused into
a translated ServiceValidationError.
"""

from __future__ import annotations

from dataclasses import dataclass
import re
from typing import Any

from .const import DRY_MATERIALS, LOGIC_SWITCHES, PRINTING_STATES, SLOTS

EXTERNAL_SLOT = SLOTS + 1
TEMP_MIN, TEMP_MAX = 1, 300  # ACE_SET_SLOT TEMP
COLOR_RE = re.compile(r"^#?([0-9A-Fa-f]{6})$")
# Klipper cuts a command at an unquoted '#', '*' or ';' and splits the rest
# with shlex (Mainsail aceCleanText): such text is refused, not mangled.
FORBIDDEN = set('"\\;#*')


class CommandRefused(Exception):
    """An action is not allowed in the current printer state."""

    def __init__(self, key: str, **placeholders: Any) -> None:
        super().__init__(key)
        self.key = key
        self.placeholders = {k: str(v) for k, v in placeholders.items()}


@dataclass(frozen=True)
class PrinterView:
    """What the rules need to know about the printer."""

    connected: bool
    ace: dict[str, Any] | None
    unit: dict[str, Any] | None
    print_state: str | None
    enabled: bool = True  # output_pin ACE_Pro

    @property
    def printing(self) -> bool:
        return self.print_state in PRINTING_STATES

    @property
    def current_tool(self) -> int:
        value = (self.ace or {}).get("current_index")
        return value if isinstance(value, int) else -1


def find_slot(unit: dict[str, Any] | None, index: int) -> dict[str, Any] | None:
    for slot in (unit or {}).get("slots") or []:
        if slot.get("index") == index:
            return slot
    return None


def clean_text(value: Any, field: str) -> str:
    text = str(value if value is not None else "").strip()
    if any(ch in FORBIDDEN or ord(ch) < 32 or ord(ch) == 127 for ch in text):
        raise CommandRefused("invalid_text", field=field)
    return text


def normal_color(value: Any) -> str:
    """#RRGGBB or RRGGBB -> RRGGBB (Klipper reads an unquoted '#' as a comment)."""
    match = COLOR_RE.match(str(value or "").strip())
    if not match:
        raise CommandRefused("invalid_color", color=value)
    return match.group(1).upper()


# ------------------------------------------------------------------ checks


def require_connected(view: PrinterView) -> dict[str, Any]:
    if not view.connected or not view.ace:
        raise CommandRefused("not_connected")
    return view.ace


def require_unit(view: PrinterView) -> dict[str, Any]:
    require_connected(view)
    unit = view.unit or {}
    if unit.get("connection_state") != "connected":
        raise CommandRefused(
            "unit_offline", state=unit.get("connection_state") or "unknown"
        )
    return unit


def require_can_move(view: PrinterView) -> dict[str, Any]:
    """aceCanMove: ACE enabled, printer idle, no tool change running."""
    ace = require_connected(view)
    unit = require_unit(view)
    if not view.enabled:
        raise CommandRefused("ace_disabled")
    if view.printing:
        raise CommandRefused("printing", state=view.print_state)
    if ace.get("toolchange_in_progress"):
        raise CommandRefused("toolchange_running")
    return unit


def edit_target(view: PrinterView, slot_number: int) -> tuple[int, dict[str, Any]]:
    """Tool and spool of slot 1-4 or of the external spool (5). During a print
    the loaded slot and the external spool feeding it are locked (K2-OpenHost
    cfsSlotInvolvedInPrint)."""
    ace = require_connected(view)
    if slot_number == EXTERNAL_SLOT:
        ext = ace.get("external_spool")
        if not isinstance(ext, dict) or not isinstance(ext.get("tool"), int):
            raise CommandRefused("external_unsupported")
        if view.printing and not view.enabled:
            raise CommandRefused("slot_in_print", slot=slot_number)
        return ext["tool"], ext
    slot = find_slot(view.unit, slot_number - 1) if 1 <= slot_number <= SLOTS else None
    if slot is None:
        raise CommandRefused("unknown_slot", slot=slot_number)
    if view.printing and view.current_tool == slot_number - 1:
        raise CommandRefused("slot_in_print", slot=slot_number)
    return slot_number - 1, slot


# ---------------------------------------------------------------- builders


def build_load(view: PrinterView, slot_number: int) -> str:
    unit = require_can_move(view)
    if not 1 <= slot_number <= SLOTS:
        raise CommandRefused("unknown_slot", slot=slot_number)
    tool = slot_number - 1
    slot = find_slot(unit, tool)
    if slot is None:
        raise CommandRefused("unknown_slot", slot=slot_number)
    if slot.get("status") == "empty":
        raise CommandRefused("slot_empty", slot=slot_number)
    if view.current_tool == tool:
        raise CommandRefused("slot_loaded", slot=slot_number)
    return f"ACE_CHANGE_TOOL TOOL={tool}"


def build_unload(view: PrinterView) -> str:
    require_can_move(view)
    if view.current_tool < 0:
        raise CommandRefused("nothing_loaded")
    return "ACE_CHANGE_TOOL TOOL=-1"


def build_dry_start(view: PrinterView, material: str) -> str:
    require_unit(view)
    material = str(material or "").strip().upper()
    if material not in DRY_MATERIALS:
        raise CommandRefused("unknown_material", material=material)
    return f"ACE_DRY MATERIAL={material}"


def build_dry_stop(view: PrinterView) -> str:
    require_unit(view)
    return "ACE_DRY_STOP"


def build_set_logic(view: PrinterView, name: str, enabled: bool) -> str:
    ace = require_connected(view)
    if name not in LOGIC_SWITCHES:
        raise CommandRefused("unknown_logic", name=name)
    if name not in (ace.get("logic") or {}):
        raise CommandRefused("logic_unsupported", name=name)
    return f"ACE_SET_LOGIC NAME={name} ENABLE={1 if enabled else 0}"


def build_rfid_scan(view: PrinterView, slot_number: int | None = None) -> str:
    """ACE_SCAN_RFID: the ACE moves the filament to read the tag, so not while
    printing (Mainsail aceCanRfidScan); needs OpenACE scan jobs."""
    ace = require_connected(view)
    unit = require_unit(view)
    if not (unit.get("firmware_features") or {}).get("fa_rfid_scan_jobs"):
        raise CommandRefused("rfid_unsupported")
    if view.printing:
        raise CommandRefused("printing", state=view.print_state)
    if ace.get("toolchange_in_progress"):
        raise CommandRefused("toolchange_running")
    if slot_number is None:
        return "ACE_SCAN_RFID INSTANCE=0 ALL=1"
    slot = find_slot(unit, slot_number - 1) if 1 <= slot_number <= SLOTS else None
    if slot is None:
        raise CommandRefused("unknown_slot", slot=slot_number)
    if slot.get("status") == "empty":
        raise CommandRefused("slot_empty", slot=slot_number)
    return f"ACE_SCAN_RFID INSTANCE=0 SLOT={slot_number - 1}"


def build_assign_slot(
    view: PrinterView, slot_number: int, filament_id: str, color: str | None = None
) -> str:
    """ACE_SLOT_ASSIGN: a library profile, with this spool's colour."""
    tool, _ = edit_target(view, slot_number)
    fid = clean_text(filament_id, "filament_id").upper()
    if not fid:
        raise CommandRefused("invalid_text", field="filament_id")
    gcode = f'ACE_SLOT_ASSIGN T={tool} ID="{fid}"'
    if color not in (None, ""):
        gcode += f" COLOR={normal_color(color)}"
    return gcode


def build_set_slot(
    view: PrinterView,
    slot_number: int,
    material: str,
    color: str,
    temp: int,
    preset: str | None = None,
) -> str:
    """ACE_SET_SLOT: a manual profile (Mainsail aceSetSlotCommand)."""
    tool, _ = edit_target(view, slot_number)
    material = re.sub(r"[\s=']+", "_", clean_text(material, "material").upper())
    if not material:
        raise CommandRefused("invalid_text", field="material")
    if not isinstance(temp, int) or not TEMP_MIN <= temp <= TEMP_MAX:
        raise CommandRefused("invalid_temp", temp=temp)
    rgb = normal_color(color)
    rgb_param = ",".join(str(int(rgb[i : i + 2], 16)) for i in (0, 2, 4))
    gcode = f'ACE_SET_SLOT T={tool} MATERIAL="{material}" COLOR="{rgb_param}" TEMP={temp}'
    preset = clean_text(preset, "preset")
    if preset:
        gcode += f' FILAMENT_SETTINGS_ID="{preset}"'
    return gcode


def build_clear_slot(view: PrinterView, slot_number: int) -> str:
    """ACE_SET_SLOT EMPTY=1: forget the filament data (the panel's "Segna vuoto"),
    never on the loaded slot."""
    tool, _ = edit_target(view, slot_number)
    if slot_number != EXTERNAL_SLOT and view.current_tool == tool:
        raise CommandRefused("slot_loaded_clear", slot=slot_number)
    return f"ACE_SET_SLOT T={tool} EMPTY=1"
