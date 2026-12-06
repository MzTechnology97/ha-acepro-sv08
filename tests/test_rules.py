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


def scan_view(print_state: str = "standby", **ace_fields) -> PrinterView:
    base = view(print_state, **ace_fields)
    unit = {**base.unit, "firmware_features": {"fa_rfid_scan_jobs": 1}}
    return PrinterView(base.connected, base.ace, unit, print_state, base.enabled)


def test_rfid_scan() -> None:
    assert rules.build_rfid_scan(scan_view()) == "ACE_SCAN_RFID INSTANCE=0 ALL=1"
    assert rules.build_rfid_scan(scan_view(), 2) == "ACE_SCAN_RFID INSTANCE=0 SLOT=1"
    assert refused(rules.build_rfid_scan, view()) == "rfid_unsupported"  # no OpenACE scan jobs
    assert refused(rules.build_rfid_scan, scan_view("printing")) == "printing"
    assert refused(rules.build_rfid_scan, scan_view(toolchange_in_progress=True), 1) == "toolchange_running"
    assert refused(rules.build_rfid_scan, scan_view(), 5) == "unknown_slot"
    empty = scan_view()
    empty.unit["slots"][1]["status"] = "empty"
    assert refused(rules.build_rfid_scan, empty, 2) == "slot_empty"


def test_assign_and_set_slot() -> None:
    assert rules.build_assign_slot(view(), 1, "gen-pla", "#ff0000") == 'ACE_SLOT_ASSIGN T=0 ID="GEN-PLA" COLOR=FF0000'
    assert rules.build_assign_slot(view(), 2, "GEN-PETG") == 'ACE_SLOT_ASSIGN T=1 ID="GEN-PETG"'
    assert (
        rules.build_set_slot(view(), 3, "petg cf", "#0A0B0C", 250, "Generic PETG @Sovol SV08")
        == 'ACE_SET_SLOT T=2 MATERIAL="PETG_CF" COLOR="10,11,12" TEMP=250 FILAMENT_SETTINGS_ID="Generic PETG @Sovol SV08"'
    )
    assert refused(rules.build_set_slot, view(), 1, "PLA", "red", 210) == "invalid_color"
    assert refused(rules.build_set_slot, view(), 1, "PLA", "#FF0000", 0) == "invalid_temp"
    assert refused(rules.build_set_slot, view(), 1, "PLA;M104", "#FF0000", 210) == "invalid_text"
    assert refused(rules.build_assign_slot, view(), 1, "GEN#PLA") == "invalid_text"
    assert refused(rules.build_assign_slot, view(), 6, "GEN-PLA") == "unknown_slot"


def test_edit_locks_while_printing() -> None:
    # T3 (slot 4) feeds the print: locked; the other slots stay editable.
    assert refused(rules.build_assign_slot, view("printing"), 4, "GEN-PLA") == "slot_in_print"
    assert rules.build_assign_slot(view("printing"), 1, "GEN-PLA") == 'ACE_SLOT_ASSIGN T=0 ID="GEN-PLA"'
    assert refused(rules.build_clear_slot, view(), 4) == "slot_loaded_clear"
    assert rules.build_clear_slot(view(), 1) == "ACE_SET_SLOT T=0 EMPTY=1"


def test_external_spool_edit() -> None:
    assert refused(rules.build_assign_slot, view(), 5, "GEN-TPU") == "external_unsupported"
    ext = {"external_spool": {"tool": 4}}
    assert rules.build_assign_slot(view(**ext), 5, "GEN-TPU") == 'ACE_SLOT_ASSIGN T=4 ID="GEN-TPU"'
    assert rules.build_set_slot(view(**ext), 5, "TPU", "#000000", 230) == 'ACE_SET_SLOT T=4 MATERIAL="TPU" COLOR="0,0,0" TEMP=230'
    assert rules.build_clear_slot(view(**ext), 5) == "ACE_SET_SLOT T=4 EMPTY=1"
    # With the ACE off the external spool feeds the print.
    printing_off = PrinterView(True, view(**ext).ace, view().unit, "printing", False)
    assert refused(rules.build_assign_slot, printing_off, 5, "GEN-TPU") == "slot_in_print"
