"""Lock rules and G-code of rules.py on the real snapshot."""

from __future__ import annotations

import copy

import pytest

from custom_components.acepro_sv08 import rules
from custom_components.acepro_sv08.rules import CommandRefused, PrinterView

from .conftest import REAL_STATUS


def view(print_state: str = "standby", enabled: bool = True, connected: bool = True, **ace_fields) -> PrinterView:
    ace = {**copy.deepcopy(REAL_STATUS["ace"]), **ace_fields}
    unit = copy.deepcopy(REAL_STATUS["ace_instance_0"])
    return PrinterView(connected, ace, unit, print_state, enabled)


def refused(func, *args) -> str:
    with pytest.raises(CommandRefused) as err:
        func(*args)
    return err.value.key


def test_slot_numbering_and_load() -> None:
    # T3 (slot 4) is loaded in the snapshot; slot 1 is T0.
    assert rules.build_load(view(), 1) == "ACE_CHANGE_TOOL TOOL=0"
    assert refused(rules.build_load, view(), 4) == "slot_loaded"
    assert refused(rules.build_load, view(), 5) == "unknown_slot"
    assert rules.build_unload(view()) == "ACE_CHANGE_TOOL TOOL=-1"


@pytest.mark.parametrize("state", ["printing", "paused"])
def test_load_unload_locked_while_printing(state: str) -> None:
    assert refused(rules.build_load, view(state), 1) == "printing"
    assert refused(rules.build_unload, view(state)) == "printing"


def test_other_locks() -> None:
    assert refused(rules.build_load, view(toolchange_in_progress=True), 1) == "toolchange_running"
    assert refused(rules.build_load, view(enabled=False), 1) == "ace_disabled"
    assert refused(rules.build_load, view(connected=False), 1) == "not_connected"
    assert refused(rules.build_unload, view(current_index=-1)) == "nothing_loaded"
    empty = view()
    empty.unit["slots"][1]["status"] = "empty"
    assert refused(rules.build_load, empty, 2) == "slot_empty"
    offline = view()
    offline.unit["connection_state"] = "reconnecting"
    assert refused(rules.build_load, offline, 1) == "unit_offline"


def test_dryer_allowed_while_printing() -> None:
    assert rules.build_dry_start(view("printing"), "petg") == "ACE_DRY MATERIAL=PETG"
    assert rules.build_dry_stop(view("printing")) == "ACE_DRY_STOP"
    assert refused(rules.build_dry_start, view(), "PVA") == "unknown_material"


def test_logic() -> None:
    assert rules.build_set_logic(view("printing"), "stall_pause", False) == "ACE_SET_LOGIC NAME=stall_pause ENABLE=0"
    # slot_pa comes with driver 8551655; the snapshot's driver does not have it yet.
    assert refused(rules.build_set_logic, view(), "slot_pa", True) == "logic_unsupported"
    assert refused(rules.build_set_logic, view(), "nope", True) == "unknown_logic"
