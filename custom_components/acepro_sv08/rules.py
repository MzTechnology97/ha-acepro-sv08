"""Lock rules and G-code builders for the ACE actions.

The rules mirror what the Mainsail ACE panel (mainsail-acepro, mixins/ace.ts
aceCanMove / aceCanUnload) allows, so a Home Assistant action refuses what the
panel greys out. The driver re-checks its own limits too.

Slots are numbered 1-4 as in the panel; slot n is tool T(n-1).

Pure Python, no Home Assistant import: services.py turns CommandRefused into
a translated ServiceValidationError.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from .const import DRY_MATERIALS, LOGIC_SWITCHES, PRINTING_STATES, SLOTS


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
