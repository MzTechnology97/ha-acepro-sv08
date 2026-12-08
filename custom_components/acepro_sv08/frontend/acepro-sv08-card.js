/*
 * ACE Pro SV08 card for Home Assistant.
 *
 * Lovelace port of the ACE panel of mainsail-acepro
 * (src/components/panels/AcePanel.vue, in the K2-OpenHost style): status row,
 * tool change progress, the ACE unit with its numbered slot tiles (the spool
 * turns while the ACE feeds it), the dryer, the print mapping and the runout
 * groups. Bundled with the acepro_sv08 integration: it follows the ACE status
 * through the acepro_sv08/subscribe websocket command and runs the
 * acepro_sv08 actions, which apply the same locks as Mainsail.
 *
 * Derived from Mainsail (GPL-3.0); this file is GPL-3.0-or-later too.
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

const CARD_VERSION = "0.4.3";
const DOMAIN = "acepro_sv08";

// Material Design Icons paths (Pictogrammers, Apache-2.0), so the card does
// not depend on ha-icon being loaded.
const ICONS = {
  TrayFull: "M18 5H6V7H18M6 9H18V11H6M2 12H4V17H20V12H22V17A2 2 0 0 1 20 19H4A2 2 0 0 1 2 17M18 13H6V15H18Z",
  Fan: "M12,11A1,1 0 0,0 11,12A1,1 0 0,0 12,13A1,1 0 0,0 13,12A1,1 0 0,0 12,11M12.5,2C17,2 17.11,5.57 14.75,6.75C13.76,7.24 13.32,8.29 13.13,9.22C13.61,9.42 14.03,9.73 14.35,10.13C18.05,8.13 22.03,8.92 22.03,12.5C22.03,17 18.46,17.1 17.28,14.73C16.78,13.74 15.72,13.3 14.79,13.11C14.59,13.59 14.28,14 13.88,14.34C15.87,18.03 15.08,22 11.5,22C7,22 6.91,18.42 9.27,17.24C10.25,16.75 10.69,15.71 10.89,14.79C10.4,14.59 9.97,14.27 9.65,13.87C5.96,15.85 2,15.07 2,11.5C2,7 5.56,6.89 6.74,9.26C7.24,10.25 8.29,10.68 9.22,10.87C9.41,10.39 9.73,9.97 10.14,9.65C8.15,5.96 8.94,2 12.5,2Z",
  AllInclusive: "M18.6,6.62C17.16,6.62 15.8,7.18 14.83,8.15L7.8,14.39C7.16,15.03 6.31,15.38 5.4,15.38C3.53,15.38 2,13.87 2,12C2,10.13 3.53,8.62 5.4,8.62C6.31,8.62 7.16,8.97 7.84,9.65L8.97,10.65L10.5,9.31L9.22,8.2C8.2,7.18 6.84,6.62 5.4,6.62C2.42,6.62 0,9.04 0,12C0,14.96 2.42,17.38 5.4,17.38C6.84,17.38 8.2,16.82 9.17,15.85L16.2,9.61C16.84,8.97 17.69,8.62 18.6,8.62C20.47,8.62 22,10.13 22,12C22,13.87 20.47,15.38 18.6,15.38C17.7,15.38 16.84,15.03 16.16,14.35L15,13.34L13.5,14.68L14.78,15.8C15.8,16.81 17.15,17.37 18.6,17.37C21.58,17.37 24,14.96 24,12C24,9 21.58,6.62 18.6,6.62Z",
  Eject: "M12,5L5.33,15H18.67M5,17H19V19H5V17Z",
  Cog: "M12,15.5A3.5,3.5 0 0,1 8.5,12A3.5,3.5 0 0,1 12,8.5A3.5,3.5 0 0,1 15.5,12A3.5,3.5 0 0,1 12,15.5M19.43,12.97C19.47,12.65 19.5,12.33 19.5,12C19.5,11.67 19.47,11.34 19.43,11L21.54,9.37C21.73,9.22 21.78,8.95 21.66,8.73L19.66,5.27C19.54,5.05 19.27,4.96 19.05,5.05L16.56,6.05C16.04,5.66 15.5,5.32 14.87,5.07L14.5,2.42C14.46,2.18 14.25,2 14,2H10C9.75,2 9.54,2.18 9.5,2.42L9.13,5.07C8.5,5.32 7.96,5.66 7.44,6.05L4.95,5.05C4.73,4.96 4.46,5.05 4.34,5.27L2.34,8.73C2.21,8.95 2.27,9.22 2.46,9.37L4.57,11C4.53,11.34 4.5,11.67 4.5,12C4.5,12.33 4.53,12.65 4.57,12.97L2.46,14.63C2.27,14.78 2.21,15.05 2.34,15.27L4.34,18.73C4.46,18.95 4.73,19.03 4.95,18.95L7.44,17.94C7.96,18.34 8.5,18.68 9.13,18.93L9.5,21.58C9.54,21.82 9.75,22 10,22H14C14.25,22 14.46,21.82 14.5,21.58L14.87,18.93C15.5,18.67 16.04,18.34 16.56,17.94L19.05,18.95C19.27,19.03 19.54,18.95 19.66,18.73L21.66,15.27C21.78,15.05 21.73,14.78 21.54,14.63L19.43,12.97Z",
  Play: "M8,5.14V19.14L19,12.14L8,5.14Z",
  SwapHorizontal: "M21,9L17,5V8H10V10H17V13M7,11L3,15L7,19V16H14V14H7V11Z",
  ArrowRightThin: "M14 16.94V12.94H5.08L5.05 10.93H14V6.94L19 11.94Z",
  Thermometer: "M15 13V5A3 3 0 0 0 9 5V13A5 5 0 1 0 15 13M12 4A1 1 0 0 1 13 5V8H11V5A1 1 0 0 1 12 4Z",
  CheckCircle: "M12 2C6.5 2 2 6.5 2 12S6.5 22 12 22 22 17.5 22 12 17.5 2 12 2M10 17L5 12L6.41 10.59L10 14.17L17.59 6.58L19 8L10 17Z",
  AlertCircleOutline: "M11,15H13V17H11V15M11,7H13V13H11V7M12,2C6.47,2 2,6.5 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M12,20A8,8 0 0,1 4,12A8,8 0 0,1 12,4A8,8 0 0,1 20,12A8,8 0 0,1 12,20Z",
  Printer3dNozzle: "M7,2H17V8H19V13H16.5L13,17H11L7.5,13H5V8H7V2M10,22H2V20H10A1,1 0 0,0 11,19V18H13V19A3,3 0 0,1 10,22Z",
  Alert: "M13 14H11V9H13M13 18H11V16H13M1 21H23L12 2L1 21Z",
  ArrowCollapseHorizontal: "M13,20V4H15.03V20H13M10,20V4H12.03V20H10M5,8L9.03,12L5,16V13H2V11H5V8M20,16L16,12L20,8V11H23V13H20V16Z",
  CallMerge: "M17,20.41L18.41,19L15,15.59L13.59,17M7.5,8H11V13.59L5.59,19L7,20.41L13,14.41V8H16.5L12,3.5",
  NfcSearchVariant: "M16.5,12C19,12 21,14 21,16.5C21,17.38 20.76,18.21 20.32,18.9L23.4,22L22,23.39L18.89,20.32C18.2,20.75 17.38,21 16.5,21C14,21 12,19 12,16.5C12,14 14,12 16.5,12M16.5,14A2.5,2.5 0 0,0 14,16.5A2.5,2.5 0 0,0 16.5,19C17.89,19 19,17.88 19,16.5A2.5,2.5 0 0,0 16.5,14M18,6V10.18C17.33,10 16.66,9.97 16,10V8H13V10.28L13.53,10.72C12.34,11.33 11.35,12.3 10.72,13.53C10.28,13.17 10,12.62 10,12C10,11.26 10.41,10.62 11,10.28V8A2,2 0 0,1 13,6H18M6,18V6H8L10,6V8H8V16H10C9.96,16.68 10,17.35 10.17,18H6M20,4H4V20H11C11.53,20.8 12.21,21.5 13.03,22H4C2.89,22 2,21.1 2,20V4A2,2 0 0,1 4,2H20A2,2 0 0,1 22,4V13.04C21.5,12.24 20.82,11.54 20,11V4Z",
  Pencil: "M20.71,7.04C21.1,6.65 21.1,6 20.71,5.63L18.37,3.29C18,2.9 17.35,2.9 16.96,3.29L15.12,5.12L18.87,8.87M3,17.25V21H6.75L17.81,9.93L14.06,6.18L3,17.25Z",
  Refresh: "M17.65,6.35C16.2,4.9 14.21,4 12,4A8,8 0 0,0 4,12A8,8 0 0,0 12,20C15.73,20 18.84,17.45 19.73,14H17.65C16.83,16.33 14.61,18 12,18A6,6 0 0,1 6,12A6,6 0 0,1 12,6C13.66,6 15.14,6.69 16.22,7.78L13,11H20V4L17.65,6.35Z",
  Close: "M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z",
  ContentSave: "M15,9H5V5H15M12,19A3,3 0 0,1 9,16A3,3 0 0,1 12,13A3,3 0 0,1 15,16A3,3 0 0,1 12,19M17,3H5C3.89,3 3,3.9 3,5V19A2,2 0 0,0 5,21H19A2,2 0 0,0 21,19V7L17,3Z",
  Eraser: "M16.24,3.56L21.19,8.5C21.97,9.29 21.97,10.55 21.19,11.34L12,20.53C10.44,22.09 7.91,22.09 6.34,20.53L2.81,17C2.03,16.21 2.03,14.95 2.81,14.16L13.41,3.56C14.2,2.78 15.46,2.78 16.24,3.56M4.22,15.58L7.76,19.11C8.54,19.9 9.8,19.9 10.59,19.11L14.12,15.58L9.17,10.63L4.22,15.58Z",
  Magnify: "M9.5,3A6.5,6.5 0 0,1 16,9.5C16,11.11 15.41,12.59 14.44,13.73L14.71,14H15.5L20.5,19L19,20.5L14,15.5V14.71L13.73,14.44C12.59,15.41 11.11,16 9.5,16A6.5,6.5 0 0,1 3,9.5A6.5,6.5 0 0,1 9.5,3M9.5,5C7,5 5,7 5,9.5C5,12 7,14 9.5,14C12,14 14,12 14,9.5C14,7 12,5 9.5,5Z",
  InformationOutline: "M11,9H13V7H11M12,20C7.59,20 4,16.41 4,12C4,7.59 7.59,4 12,4C16.41,4 20,7.59 20,12C20,16.41 16.41,20 12,20M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M11,17H13V11H11V17Z",
  PackageVariantClosed: "M21,16.5C21,16.88 20.79,17.21 20.47,17.38L12.57,21.82C12.41,21.94 12.21,22 12,22C11.79,22 11.59,21.94 11.43,21.82L3.53,17.38C3.21,17.21 3,16.88 3,16.5V7.5C3,7.12 3.21,6.79 3.53,6.62L11.43,2.18C11.59,2.06 11.79,2 12,2C12.21,2 12.41,2.06 12.57,2.18L20.47,6.62C20.79,6.79 21,7.12 21,7.5V16.5M12,4.15L10.11,5.22L16,8.61L17.96,7.5L12,4.15M6.04,7.5L12,10.85L13.96,9.75L8.08,6.35L6.04,7.5M5,15.91L11,19.29V12.58L5,9.21V15.91M19,15.91V9.21L13,12.58V19.29L19,15.91Z",
  NfcVariant: "M18,6H13A2,2 0 0,0 11,8V10.28C10.41,10.62 10,11.26 10,12A2,2 0 0,0 12,14C13.11,14 14,13.1 14,12C14,11.26 13.6,10.62 13,10.28V8H16V16H8V8H10V6H8L6,6V18H18M20,20H4V4H20M20,2H4A2,2 0 0,0 2,4V20A2,2 0 0,0 4,22H20C21.11,22 22,21.1 22,20V4C22,2.89 21.11,2 20,2Z",
};

const STRINGS = {
  en: {
    unavailable: "ACE status unavailable: {reason}",
    not_loaded: "the ACE Pro SV08 integration is not set up (or entry_id in the card is wrong)",
    not_connected: "Moonraker is not connected or Klippy is not ready",
    loading_status: "waiting for the first update",
    unload: "Unload", unload_tool: "Unload {tool}", settings: "ACE settings",
    while_printing: "Not available while printing",
    disabled: "ACE Pro support is off: tool changes and slot moves are ignored.",
    no_data: "no data", idle: "idle", support_off: "support off", toolchange: "tool change", printing: "printing",
    tool_loaded: "{tool} loaded", no_tool: "No tool loaded",
    path_slot: "Slot", path_splitter: "Splitter", path_toolhead: "Toolhead sensor", path_printhead: "Printhead",
    no_slot_feeds: "No ACE slot feeds the printhead", path_on: "Triggered", path_off: "Not triggered",
    splitter_hint: "Filament sensor at the splitter", toolhead_hint: "Filament sensor at the extruder entry",
    head_hint: "Loaded tool and hotend temperature",
    sensor_on: "filament", sensor_off: "empty", toolhead: "Toolhead", splitter: "Splitter",
    runout_swap: "Runout swap", mapping: "Tool map", mapping_hint: "Tool in the file → ACE slot that prints it",
    blocked: "Start blocked: {error}",
    changing: "Tool change → {tool}", changing_unload: "Unloading",
    phase_heat: "Heating", phase_cut: "Cutting", phase_retract: "Retracting", phase_load: "Loading",
    phase_purge: "Purging", phase_wipe: "Wiping",
    temp_hint: "ACE chamber temperature",
    active: "Active", src_rfid: "RFID", src_library: "Library", src_manual: "Manual",
    empty: "Empty", not_set: "Not set", no_filament: "No filament", assign: "Assign a filament",
    load: "Load {tool}", feeding: "feeding",
    left_of: "{left} of {total} m, ~{grams} g", left_m: "{m} m left", left_g: "{g} g left", klipper_estimate: "Klipper estimate",
    external: "External spool", ext_spare: "used with the ACE off", ext_in_use: "in use: ACE off",
    dryer: "Dryer", dryer_idle: "Idle", dryer_error: "Error: {status}", dryer_left: "{left} left",
    dry_stop: "Stop", dry_for_unit: "for these spools",
    print_mapping: "Print mapping",
    m_auto: "auto", m_chosen: "chosen", m_replaced: "replaced", m_as_sliced: "as sliced", m_blocked: "blocked",
    color_differs: "Colour differs from the file",
    sequence: "Active sequence", spools: "{n} spools", custom_order: "custom order", slot_order: "slot order",
    in_use: "in use", group_active: "active", no_groups: "No two ready spools share material and colour. Runout swap uses the match mode.",
    logic: "Driver behaviour",
    l_spool_handoff: "Spool handoff", h_spool_handoff: "At the end of a spool an identical one follows its tail without stopping",
    l_stall_pause: "Pause on filament stall", h_stall_pause: "The ACE did not push for 150 mm of extrusion: clogged nozzle or jam",
    l_prefer_loaded: "Keep a loaded identical spool", h_prefer_loaded: "Only when you chose no slot and no manual order",
    l_auto_unload: "Unload after print", h_auto_unload: "Only after a finished print, not after a cancel or an error",
    l_orbiter_first: "ACE idle while unloading", h_orbiter_first: "The extruder forms the tip and pulls the filament out alone, then the ACE retracts",
    l_slot_pa: "Spool pressure advance", h_slot_pa: "On load, use the library PA of the filament (else printer.cfg); a PA in the G-code wins",
    st_ready: "ready", st_empty: "empty", st_feeding: "feeding", st_unwinding: "unwinding", st_shifting: "shifting",
    st_preload: "preload", st_identifying: "identifying", st_unknown: "unknown",
    st_connected: "connected", st_connecting: "connecting…", st_initializing: "starting…", st_reconnecting: "reconnecting…",
    st_disconnected: "disconnected", st_disabled: "disabled", st_error: "error",
    st_exact: "material and colour", st_material: "material only", st_next: "next ready slot",
    confirm_load: "Load {tool} ({name})? The printer heats, unloads the current tool and purges the new filament.",
    confirm_unload: "Unload {tool} back into the ACE?",
    confirm_dry_stop: "Stop drying? It turns off the ACE heater and fans.",
    scan_all: "Scan RFID tags", rescan: "Reread RFID of {tool}", scanning: "reading RFID…",
    confirm_scan_all: "Read the RFID tags of every spool? The ACE moves each filament a little to read it.",
    confirm_scan: "Reread the RFID tag of {tool}? The ACE moves the filament a little to read it.",
    edit_slot: "Edit filament", edit_locked: "This spool feeds the print in progress",
    dlg_edit: "Slot filament", slot_label: "Slot {n}", ext_label: "External spool",
    tab_library: "Library", tab_manual: "Manual", brand: "Brand", material: "Material", all: "All",
    search: "Search name, brand or ID", profiles_count: "{n} matching profiles", no_profiles: "No matching profile in the library",
    no_library: "Filament library not available: {error}", loading_library: "Loading the filament library…",
    color_spool: "Spool colour", temp_field: "Nozzle °C", preset_field: "OrcaSlicer preset", current: "Current",
    generic: "Generic", system_profile: "system",
    library_note: "The profile comes from the library; the colour is stored on this slot only.",
    manual_note: "Material, colour and temperature are stored on this slot only.",
    save: "Save", clear_slot: "Mark empty", close: "Close", reread_btn: "Reread RFID",
    confirm_clear: "Mark {tool} empty? Only the filament data saved for the slot is deleted.",
    cancel: "Cancel", confirm: "Confirm", sent: "Sent: {cmd}", failed: "Failed: {err}",
  },
  it: {
    unavailable: "Stato ACE non disponibile: {reason}",
    not_loaded: "l'integrazione ACE Pro SV08 non è configurata (o entry_id nella card è sbagliato)",
    not_connected: "Moonraker non è connesso o Klippy non è pronto",
    loading_status: "in attesa del primo aggiornamento",
    unload: "Scarica", unload_tool: "Scarica {tool}", settings: "Impostazioni ACE",
    while_printing: "Non disponibile durante la stampa",
    disabled: "Supporto ACE Pro disattivato. Cambi tool e movimenti degli slot vengono ignorati.",
    no_data: "nessun dato", idle: "inattivo", support_off: "supporto disattivato", toolchange: "cambio tool", printing: "in stampa",
    tool_loaded: "{tool} caricato", no_tool: "Nessun tool caricato",
    path_slot: "Slot", path_splitter: "Splitter", path_toolhead: "Sensore testina", path_printhead: "Testina",
    no_slot_feeds: "Nessuno slot dell'ACE alimenta la testina", path_on: "Rilevato", path_off: "Non rilevato",
    splitter_hint: "Sensore filamento dello splitter", toolhead_hint: "Sensore filamento all'ingresso dell'estrusore",
    head_hint: "Tool caricato e temperatura dell'hotend",
    sensor_on: "filamento", sensor_off: "vuoto", toolhead: "Toolhead", splitter: "Splitter",
    runout_swap: "Runout swap", mapping: "Mappatura", mapping_hint: "Tool nel file → slot ACE che lo stampa",
    blocked: "Avvio bloccato: {error}",
    changing: "Cambio tool → {tool}", changing_unload: "Scaricamento",
    phase_heat: "Riscaldamento", phase_cut: "Taglio", phase_retract: "Ritrazione", phase_load: "Caricamento",
    phase_purge: "Spurgo", phase_wipe: "Pulizia",
    temp_hint: "Temperatura della camera ACE",
    active: "Attivo", src_rfid: "RFID", src_library: "Libreria", src_manual: "Manuale",
    empty: "Vuoto", not_set: "Non impostato", no_filament: "Nessun filamento", assign: "Assegna un filamento",
    load: "Carica {tool}", feeding: "in alimentazione",
    left_of: "{left} di {total} m, ~{grams} g", left_m: "{m} m rimasti", left_g: "{g} g rimasti", klipper_estimate: "stima Klipper",
    external: "Bobina esterna", ext_spare: "usata con ACE spento", ext_in_use: "in uso: ACE spento",
    dryer: "Essiccatore", dryer_idle: "Inattivo", dryer_error: "Errore: {status}", dryer_left: "{left} rimanenti",
    dry_stop: "Ferma", dry_for_unit: "per queste bobine",
    print_mapping: "Mappatura di stampa",
    m_auto: "automatico", m_chosen: "scelto", m_replaced: "sostituito", m_as_sliced: "come nel file", m_blocked: "bloccato",
    color_differs: "Colore diverso dal file",
    sequence: "Sequenza attiva", spools: "{n} bobine", custom_order: "ordine personalizzato", slot_order: "ordine degli slot",
    in_use: "in uso", group_active: "attivo", no_groups: "Nessuna coppia di bobine pronte ha stesso materiale e colore. Il runout swap usa la modalità di abbinamento.",
    logic: "Logica driver",
    l_spool_handoff: "Passaggio a fine bobina", h_spool_handoff: "A fine bobina, una bobina identica segue la coda della vecchia senza fermarsi",
    l_stall_pause: "Pausa se il filamento si ferma", h_stall_pause: "L'ACE non ha spinto per 150 mm di estrusione: ugello intasato o inceppamento",
    l_prefer_loaded: "Tieni una bobina identica già caricata", h_prefer_loaded: "Solo se non hai scelto uno slot né una sequenza manuale",
    l_auto_unload: "Scarica a fine stampa", h_auto_unload: "Solo a stampa completata: non dopo un annullamento o un errore",
    l_orbiter_first: "ACE fermo durante lo scarico", h_orbiter_first: "L'estrusore forma la punta ed estrae il filamento da solo, poi l'ACE ritrae",
    l_slot_pa: "Pressure advance della bobina", h_slot_pa: "Al caricamento usa il PA del filamento in libreria (altrimenti quello di printer.cfg); un PA nel G-code vince",
    st_ready: "pronto", st_empty: "vuoto", st_feeding: "in alimentazione", st_unwinding: "svolgimento", st_shifting: "spostamento",
    st_preload: "precarico", st_identifying: "identificazione", st_unknown: "sconosciuto",
    st_connected: "connesso", st_connecting: "connessione…", st_initializing: "avvio…", st_reconnecting: "riconnessione…",
    st_disconnected: "disconnesso", st_disabled: "disattivato", st_error: "errore",
    st_exact: "materiale e colore", st_material: "solo materiale", st_next: "prossimo slot pronto",
    confirm_load: "Caricare {tool} ({name})? La stampante scalda, scarica il tool attuale e spurga il nuovo filamento.",
    confirm_unload: "Scaricare {tool} riportandolo nell'ACE?",
    confirm_dry_stop: "Fermare l'essiccazione? Spegne il riscaldatore e le ventole dell'ACE.",
    scan_all: "Scansiona i tag RFID", rescan: "Rileggi RFID di {tool}", scanning: "lettura RFID…",
    confirm_scan_all: "Leggere i tag RFID di tutte le bobine? L'ACE muove un poco ogni filamento per leggerlo.",
    confirm_scan: "Rileggere il tag RFID di {tool}? L'ACE muove un poco il filamento per leggerlo.",
    edit_slot: "Modifica il filamento", edit_locked: "Questa bobina alimenta la stampa in corso",
    dlg_edit: "Filamento dello slot", slot_label: "Slot {n}", ext_label: "Bobina esterna",
    tab_library: "Libreria", tab_manual: "Manuale", brand: "Marca", material: "Materiale", all: "Tutti",
    search: "Cerca nome, marca o ID", profiles_count: "{n} profili corrispondenti", no_profiles: "Nessun profilo corrispondente in libreria",
    no_library: "Libreria filamenti non disponibile: {error}", loading_library: "Caricamento della libreria filamenti…",
    color_spool: "Colore della bobina", temp_field: "Ugello °C", preset_field: "Preset OrcaSlicer", current: "Attuale",
    generic: "Generico", system_profile: "di sistema",
    library_note: "Il profilo arriva dalla libreria; il colore vale solo per questo slot.",
    manual_note: "Materiale, colore e temperatura valgono solo per questo slot.",
    save: "Salva", clear_slot: "Segna vuoto", close: "Chiudi", reread_btn: "Rileggi RFID",
    confirm_clear: "Segnare {tool} come vuoto? Vengono cancellati solo i dati del filamento salvati per lo slot.",
    cancel: "Annulla", confirm: "Conferma", sent: "Inviato: {cmd}", failed: "Non riuscito: {err}",
  },
};

const LOGIC = ["spool_handoff", "stall_pause", "prefer_loaded", "auto_unload", "orbiter_first", "slot_pa"];

// The ACE_DRY presets (sv08_ace.cfg) with the materials each one suits (Mainsail ACE_DRY_PRESETS).
const DRY_PRESETS = [
  { id: "PLA", temp: 45, minutes: 240, materials: ["PLA", "PLA+", "PLA-CF", "PVA"] },
  { id: "PETG", temp: 55, minutes: 360, materials: ["PETG", "PETG-CF"] },
  { id: "TPU", temp: 50, minutes: 360, materials: ["TPU"] },
  { id: "ABS", temp: 65, minutes: 360, materials: ["ABS", "HIPS", "PC"] },
  { id: "ASA", temp: 65, minutes: 360, materials: ["ASA"] },
  { id: "PA", temp: 65, minutes: 480, materials: ["PA", "PA-CF", "NYLON"] },
];

const EMPTY_COLOR = "#757575";

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[c]);
}

function icon(name, cls = "") {
  return `<svg class="icon ${cls}" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name] || ""}"/></svg>`;
}

function rgbHex(color) {
  if (!Array.isArray(color) || color.length < 3) return null;
  return "#" + color.slice(0, 3).map((c) => Math.max(0, Math.min(255, Number(c) || 0)).toString(16).padStart(2, "0")).join("");
}

function slotColor(slot) {
  return slot && slot.status !== "empty" ? rgbHex(slot.color) || EMPTY_COLOR : EMPTY_COLOR;
}

/** CSS colour from the driver's "#RRGGBB" strings only (they end up in style attributes). */
function safeColor(value) {
  return /^#[0-9a-f]{6}$/i.test(value || "") ? value : EMPTY_COLOR;
}

/** Contrast outline so black or white filament stays visible on any theme. */
function colorOutline(color) {
  const hex = /^#[0-9a-f]{6}$/i.test(color) ? color.slice(1) : "808080";
  const [r, g, b] = [0, 2, 4].map((offset) => {
    const channel = parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  if (luminance < 0.03) return "rgba(255, 255, 255, 0.45)";
  if (luminance > 0.8) return "rgba(0, 0, 0, 0.35)";
  return "transparent";
}

function formatDuration(seconds) {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`;
}

function formatMinutes(minutes) {
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return rest ? `${Math.floor(minutes / 60)} h ${rest} min` : `${minutes / 60} h`;
}

/** Exact material first, then the longest known material the name starts with ("PLA Matte" -> PLA). */
function presetFor(material) {
  const key = String(material || "").toUpperCase().replace(/[\s_]+/g, "");
  if (!key) return null;
  let best = null;
  let bestLength = 0;
  for (const preset of DRY_PRESETS) {
    for (const m of preset.materials) {
      if (key === m) return preset;
      if (key.startsWith(m) && m.length > bestLength) { best = preset; bestLength = m.length; }
    }
  }
  return best;
}

class AceProSv08Card extends HTMLElement {
  static getStubConfig() {
    return {};
  }

  setConfig(config) {
    this._config = { confirm: true, ...(config || {}) };
    this._signature = null;
    this._menuOpen = false;
    this._confirmAction = null;
    this._busy = {};
    this._toast = null;
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" });
      this.shadowRoot.addEventListener("click", (event) => this._onClick(event));
      this.shadowRoot.addEventListener("input", (event) => this._onInput(event));
      this.shadowRoot.addEventListener("change", (event) => this._onInput(event, true));
    }
    // Another printer means another subscription.
    if (this._subscribedEntry !== undefined && this._subscribedEntry !== (this._config.entry_id || null)) {
      this._unsubscribe();
      this._live = null;
    }
    this._render();
    this._subscribe();
  }

  set hass(hass) {
    const language = hass?.locale?.language || hass?.language || "";
    const first = !this._hass;
    this._hass = hass;
    if (first || language !== this._language) {
      this._language = language;
      this._render();
    }
    this._subscribe();
  }

  connectedCallback() {
    this._subscribe();
  }

  disconnectedCallback() {
    this._unsubscribe();
  }

  getCardSize() {
    return 9;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  // ---------------------------------------------------------------- data

  /** Live status pushed by the integration: no polling, no state attributes. */
  _subscribe() {
    if (this._unsub || this._subscribing || !this._hass?.connection || !this.isConnected || !this._config) return;
    const entryId = this._config.entry_id || null;
    const message = { type: `${DOMAIN}/subscribe` };
    if (entryId) message.entry_id = entryId;
    this._subscribing = true;
    this._subscribedEntry = entryId;
    this._hass.connection.subscribeMessage((payload) => this._onLive(payload), message)
      .then((unsub) => {
        this._subscribing = false;
        if (!this.isConnected) { unsub(); return; }
        this._unsub = unsub;
        this._error = null;
      })
      .catch((err) => {
        this._subscribing = false;
        this._error = err?.code === "not_found" || err?.code === "unknown_command" ? "not_loaded" : "not_connected";
        this._render();
        // The integration may still be starting: try again later.
        clearTimeout(this._retryTimer);
        this._retryTimer = setTimeout(() => this._subscribe(), 15000);
      });
  }

  _unsubscribe() {
    clearTimeout(this._retryTimer);
    if (this._unsub) {
      const unsub = this._unsub;
      this._unsub = null;
      Promise.resolve(unsub()).catch(() => {});
    }
  }

  _onLive(payload) {
    const signature = JSON.stringify(payload);
    if (signature === this._signature) return;
    this._signature = signature;
    this._live = payload;
    this._render();
    if (this._edit) this._renderDialogStatus();
  }

  get _table() {
    const lang = (this._hass?.locale?.language || this._hass?.language || "en").split("-")[0];
    return STRINGS[lang] || STRINGS.en;
  }

  _t(key, vars = {}) {
    const text = this._table[key] ?? STRINGS.en[key] ?? key;
    return text.replace(/\{(\w+)\}/g, (_, name) => (name in vars ? vars[name] : `{${name}}`));
  }

  /** Name of a driver state (aceLabels.ts); unknown values pass through. */
  _state(value) {
    if (!value) return "";
    return this._table[`st_${value}`] ?? STRINGS.en[`st_${value}`] ?? value;
  }

  get _ace() {
    return this._live?.ace || null;
  }

  get _unit() {
    return this._live?.unit || {};
  }

  get _online() {
    return !!this._live?.connected && !!this._live?.klippy_ready;
  }

  get _printing() {
    return ["printing", "paused"].includes(this._live?.print_state);
  }

  get _currentTool() {
    const value = this._ace?.current_index;
    return typeof value === "number" ? value : -1;
  }

  get _unitConnected() {
    return this._unit.connection_state === "connected";
  }

  /** aceCanMove: the integration re-checks the same lock. */
  get _canMove() {
    return this._online && this._unitConnected && this._live?.enabled !== false
      && !this._printing && !this._ace?.toolchange_in_progress;
  }

  get _slots() {
    return [...(this._unit.slots || [])].sort((a, b) => a.index - b.index);
  }

  /** OpenACE reads tags on demand (fa_rfid_scan_jobs), as Mainsail canScan. */
  get _scanSupported() {
    return !!this._unit.firmware_features?.fa_rfid_scan_jobs;
  }

  /** aceCanRfidScan: the ACE moves the filament, so not while printing. */
  get _canScan() {
    return this._online && this._unitConnected && !this._printing && !this._ace?.toolchange_in_progress;
  }

  /** Our command is running, or the firmware still has this slot queued or reading. */
  _scanning(tool) {
    const job = this._unit.rfid_job || {};
    return !!this._busy[`scan_${tool}`] || !!this._busy.scan_all
      || ((job.pending_mask || 0) & (1 << tool)) !== 0 || job.active_slot_plus1 === tool + 1;
  }

  /** During a print the loaded slot, or the external spool with the ACE off, is locked. */
  _editLocked(tool, external) {
    if (!this._online) return true;
    if (!this._printing) return false;
    return external ? this._live?.enabled === false : tool === this._currentTool;
  }

  /** User-facing name of an ACE tool: its slot, not the T number (mainsail-acepro aceToolLabel). */
  _toolLabel(tool) {
    const slot = this._slots.find((s) => (s.tool ?? s.index) === tool);
    if (slot) return `Slot ${slot.index + 1}`;
    if (this._ace?.external_spool?.tool === tool) return this._t("external");
    return `T${tool}`;
  }

  _slot(tool) {
    return this._slots.find((s) => s.index === tool) || null;
  }

  _slotMaterial(slot) {
    return slot?.material || slot?.custom_name || "";
  }

  _connectionColor(state) {
    if (state === "connected") return "success";
    return ["connecting", "initializing", "reconnecting"].includes(state) ? "warning" : "error";
  }

  // ------------------------------------------------------------- actions

  _onClick(event) {
    const target = event.target.closest("[data-action]");
    const inMenu = event.target.closest(".menu, .menu-btn");
    if (!inMenu && this._menuOpen) {
      this._menuOpen = false;
      if (!target) { this._render(); return; }
    }
    if (!target || target.disabled) return;
    const action = target.dataset.action;
    const tool = Number(target.dataset.tool);
    switch (action) {
      case "menu":
        this._menuOpen = !this._menuOpen;
        this._render();
        break;
      case "logic": {
        const name = target.dataset.name;
        const on = !(this._ace?.logic || {})[name];
        this._call("set_logic", { name, enabled: on }, `ACE_SET_LOGIC NAME=${name} ENABLE=${on ? 1 : 0}`, `logic_${name}`);
        break;
      }
      case "load": {
        const slot = this._slot(tool);
        const name = slot?.name || this._slotMaterial(slot) || this._toolLabel(tool);
        this._ask(this._t("confirm_load", { tool: this._toolLabel(tool), name }), "load_slot", { slot: tool + 1 }, `ACE_CHANGE_TOOL TOOL=${tool}`, `load_${tool}`);
        break;
      }
      case "unload":
        this._ask(this._t("confirm_unload", { tool: this._toolLabel(this._currentTool) }), "unload", {}, "ACE_CHANGE_TOOL TOOL=-1", "unload");
        break;
      case "dry":
        this._call("dry_start", { material: target.dataset.material }, `ACE_DRY MATERIAL=${target.dataset.material}`, "dry");
        break;
      case "dry-stop":
        this._ask(this._t("confirm_dry_stop"), "dry_stop", {}, "ACE_DRY_STOP", "dry");
        break;
      case "scan-all":
        if (this._canScan) this._ask(this._t("confirm_scan_all"), "rfid_scan", {}, "ACE_SCAN_RFID INSTANCE=0 ALL=1", "scan_all");
        break;
      case "scan":
        if (this._canScan) this._ask(this._t("confirm_scan", { tool: this._toolLabel(tool) }), "rfid_scan", { slot: tool + 1 }, `ACE_SCAN_RFID INSTANCE=0 SLOT=${tool}`, `scan_${tool}`);
        break;
      case "edit": {
        const external = target.dataset.ext === "1";
        if (!this._editLocked(tool, external)) this._openDialog(tool, external);
        break;
      }
      case "dlg-close":
        this._dlg?.close();
        break;
      case "dlg-tab":
        if (this._edit) { this._edit.tab = target.dataset.tab; this._renderDialog(); }
        break;
      case "dlg-pick":
        this._pickProfile(target.dataset.id);
        break;
      case "dlg-save":
        this._saveDialog();
        break;
      case "dlg-clear":
        this._clearDialogSlot();
        break;
      case "dlg-reread": {
        const e = this._edit;
        if (e && !e.external && this._canScan) {
          this._dlg.close();
          this._ask(this._t("confirm_scan", { tool: this._toolLabel(e.tool) }), "rfid_scan", { slot: e.tool + 1 }, `ACE_SCAN_RFID INSTANCE=0 SLOT=${e.tool}`, `scan_${e.tool}`);
        }
        break;
      }
      case "confirm-yes": {
        const { service, data, gcode, key } = this._confirmAction || {};
        this._confirmAction = null;
        if (service) this._call(service, data, gcode, key);
        else this._render();
        break;
      }
      case "confirm-no":
        this._confirmAction = null;
        this._render();
        break;
      default:
        break;
    }
  }

  _ask(text, service, data, gcode, key) {
    if (!this._config.confirm) { this._call(service, data, gcode, key); return; }
    this._confirmAction = { text, service, data, gcode, key };
    this._render();
  }

  /** Run an acepro_sv08 action; gcode is only the label shown to the user. */
  async _call(service, data, gcode, key) {
    if (!this._hass || !this._online) return;
    const entryId = this._config.entry_id || this._live?.entry_id;
    this._busy[key] = Date.now();
    this._render();
    try {
      await this._hass.callService(DOMAIN, service, { ...(entryId ? { entry_id: entryId } : {}), ...data });
      this._showToast(this._t("sent", { cmd: gcode }));
    } catch (err) {
      this._showToast(this._t("failed", { err: err?.message || err }), true);
    }
    // Tool changes run in the background; the live status shows their progress.
    setTimeout(() => { delete this._busy[key]; this._render(); }, 4000);
  }

  _showToast(text, error = false) {
    this._toast = { text, error };
    this._render();
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => { this._toast = null; this._render(); }, 3500);
  }

  // -------------------------------------------------------------- render

  _render() {
    if (!this.shadowRoot || !this._config) return;
    const ace = this._hass ? this._ace : null;
    const title = esc(this._config.title || "ACE Pro");
    let body;
    if (!ace) {
      const reason = this._error ? this._t(this._error)
        : (this._live && !this._online ? this._t("not_connected") : this._t("loading_status"));
      body = `<div class="notice">${icon("AlertCircleOutline")} ${esc(this._t("unavailable", { reason }))}</div>`;
    } else {
      body = this._renderBody(ace);
    }
    // The dialog lives outside the re-rendered card, so a status update does
    // not wipe what is being typed into it.
    if (!this._main) {
      this.shadowRoot.innerHTML = `<style>${STYLE}</style><div class="main"></div><dialog class="dlg"></dialog>`;
      this._main = this.shadowRoot.querySelector(".main");
      this._dlg = this.shadowRoot.querySelector(".dlg");
      this._dlg.addEventListener("close", () => { this._edit = null; this._dlg.innerHTML = ""; });
      this._dlg.addEventListener("click", (event) => { if (event.target === this._dlg) this._dlg.close(); });
    }
    this._main.innerHTML = `
      <ha-card>
        <div class="wrap">
          <header class="head">
            ${icon("TrayFull", "head-icon")}
            <span class="head-title">${title}</span>
            ${ace ? this._renderHeaderButtons(ace) : ""}
          </header>
          ${body}
          ${this._toast ? `<div class="toast ${this._toast.error ? "toast--error" : ""}" role="status">${esc(this._toast.text)}</div>` : ""}
        </div>
        ${this._confirmAction ? this._renderConfirm() : ""}
      </ha-card>`;
  }

  _btn({ action, iconName, title, disabled = false, busy = false, extra = "", cls = "" }) {
    return `<button class="icon-btn ${cls} ${busy ? "busy" : ""}" data-action="${action}" ${extra}
      title="${esc(title)}" aria-label="${esc(title)}" ${disabled ? "disabled" : ""}>${icon(iconName)}</button>`;
  }

  _renderHeaderButtons(ace) {
    const tool = this._currentTool;
    const canUnload = this._canMove && tool >= 0;
    const unloadTitle = this._printing ? this._t("while_printing") : (tool >= 0 ? this._t("unload_tool", { tool: this._toolLabel(tool) }) : this._t("unload"));
    const logic = ace.logic || {};
    const menu = this._menuOpen ? `<div class="menu" role="menu">
        <div class="menu-header">${esc(this._t("logic"))}</div>
        ${LOGIC.filter((name) => name in logic).map((name) => `<button class="menu-item" role="menuitemcheckbox"
            aria-checked="${logic[name] ? "true" : "false"}" data-action="logic" data-name="${name}" ${this._online ? "" : "disabled"}>
            <span class="menu-text"><span>${esc(this._t(`l_${name}`))}</span><small>${esc(this._t(`h_${name}`))}</small></span>
            <span class="switch ${logic[name] ? "switch--on" : ""} ${this._busy[`logic_${name}`] ? "busy" : ""}"></span>
          </button>`).join("")}
        <div class="menu-version">${esc([this._unit.firmware ? `fw ${this._unit.firmware}` : "", `card v${CARD_VERSION}`].filter(Boolean).join(" · "))}</div>
      </div>` : "";
    const scan = this._scanSupported
      ? this._btn({ action: "scan-all", iconName: "NfcSearchVariant", title: this._printing ? this._t("while_printing") : this._t("scan_all"),
        disabled: !this._canScan, busy: !!this._busy.scan_all })
      : "";
    return `<span class="head-actions">
        ${scan}
        ${this._btn({ action: "unload", iconName: "Eject", title: unloadTitle, disabled: !canUnload, busy: !!this._busy.unload })}
        <span class="menu-anchor">
          ${this._btn({ action: "menu", iconName: "Cog", title: this._t("settings"), cls: "menu-btn", extra: `aria-expanded="${this._menuOpen}"` })}
          ${menu}
        </span>
      </span>`;
  }

  _renderBody(ace) {
    return `
      ${this._live.enabled === false ? `<div class="alert alert--info">${esc(this._t("disabled"))}</div>` : ""}
      ${this._renderStatusRow(ace)}
      ${this._renderPath(ace)}
      ${this._renderUnit()}
      ${this._renderMapping(ace)}
      ${this._renderRunout(ace)}`;
  }

  /** Like K2's "OK · IDLE": the unit connection, then what the ACE is doing (AceStatusRow). */
  _renderStatusRow(ace) {
    const state = this._unit.connection_state;
    const color = this._connectionColor(state);
    let activity = this._t("idle");
    if (this._live.enabled === false) activity = this._t("support_off");
    else if (ace.toolchange_in_progress) activity = this._t("toolchange");
    else if (this._printing) activity = this._t("printing");
    const connection = this._state(state) || this._t("no_data");
    const tool = this._currentTool;
    const chips = [
      `<span class="chip chip--${color}">${icon(color === "success" ? "CheckCircle" : "AlertCircleOutline")}${esc(`${connection} · ${activity}`.toUpperCase())}</span>`,
      `<span class="chip ${tool >= 0 ? "chip--primary" : ""}">${icon("Printer3dNozzle")}${esc(tool >= 0 ? this._t("tool_loaded", { tool: this._toolLabel(tool) }) : this._t("no_tool"))}</span>`,
    ];
    for (const [key, label] of [["toolhead_sensor", "toolhead"], ["rdm_sensor", "splitter"]]) {
      const value = ace[key];
      if (typeof value !== "boolean") continue;
      chips.push(`<span class="chip ${value ? "chip--success" : ""}">${esc(this._t(label))}: ${esc(this._t(value ? "sensor_on" : "sensor_off"))}</span>`);
    }
    if (ace.endless_spool_enabled) {
      chips.push(`<span class="chip chip--success">${icon("AllInclusive")}${esc(this._t("runout_swap"))}: ${esc(this._state(ace.endless_spool_match_mode || "exact"))}</span>`);
    }
    const map = Object.entries(ace.tool_map || {}).map(([from, to]) => `T${from} → ${this._toolLabel(Number(to))}`).join(", ");
    if (map) {
      const hint = this._t("mapping_hint") + (ace.tool_map_file ? ` (${ace.tool_map_file})` : "");
      chips.push(`<span class="chip ${ace.tool_map_active ? "chip--primary" : ""}" title="${esc(hint)}">${esc(this._t("mapping"))}: ${esc(map)}</span>`);
    }
    const mapping = ace.print_mapping;
    if (mapping && mapping.ok === false) {
      chips.push(`<span class="chip chip--error chip--wrap" title="${esc(mapping.filename || "")}">${icon("AlertCircleOutline")}${esc(this._t("blocked", { error: mapping.error || "" }))}</span>`);
    }
    return `<div class="chips">${chips.join("")}</div>`;
  }

  _renderProgress(ace) {
    if (!ace.toolchange_in_progress) return "";
    const target = ace.target_index;
    const label = typeof target === "number" && target >= 0 ? this._t("changing", { tool: this._toolLabel(target) }) : this._t("changing_unload");
    const phase = ace.toolchange_phase ? this._t(`phase_${ace.toolchange_phase}`) : "";
    return `<div class="operation"><span class="spinner"></span>${esc(label)}${phase ? ` · ${esc(phase)}` : ""}</div>`;
  }

  // Filament path as K2-OpenHost's CFS -> encoder -> buffer -> printhead:
  // ACE slot -> splitter (rdm_sensor) -> toolhead sensor -> printhead.

  /** The slot feeding the printhead, or the one a tool change is loading. */
  _pathSlot(ace) {
    const target = ace.toolchange_in_progress && typeof ace.target_index === "number" && ace.target_index >= 0 ? ace.target_index : null;
    const tool = target ?? (this._currentTool >= 0 ? this._currentTool : null);
    if (tool === null) return null;
    const ext = ace.external_spool;
    if (ext && ext.tool === tool) return { ...ext, external: true };
    const slot = this._slots.find((s) => s.index === tool);
    return slot && slot.status !== "empty" ? slot : null;
  }

  _pathSteps(ace) {
    const slot = this._pathSlot(ace);
    const tool = slot ? (slot.external ? slot.tool : slot.index) : null;
    const sensor = (value) => (typeof value === "boolean" ? this._t(value ? "path_on" : "path_off") : "--");
    const extruder = this._live.extruder || {};
    const temp = typeof extruder.temperature === "number"
      ? `${extruder.temperature.toFixed(0)}${extruder.target ? ` / ${extruder.target.toFixed(0)}` : ""} °C` : "";
    const loaded = this._currentTool;
    return [
      {
        key: "slot", label: this._t("path_slot"),
        value: slot ? (slot.external ? this._t("external") : `Slot ${tool + 1}`) : "--",
        sub: slot ? (slot.material || "") : "",
        hint: slot ? [slot.external ? this._t("external") : `Slot ${tool + 1}`, slot.name || slot.brand].filter(Boolean).join(" · ") : this._t("no_slot_feeds"),
        on: !!slot, error: false, color: slot ? slotColor(slot) : null,
      },
      {
        key: "splitter", label: this._t("path_splitter"), icon: "CallMerge", value: sensor(ace.rdm_sensor),
        hint: this._t("splitter_hint"), on: ace.rdm_sensor === true, error: false,
      },
      {
        key: "toolhead", label: this._t("path_toolhead"), icon: "ArrowCollapseHorizontal", value: sensor(ace.toolhead_sensor),
        hint: this._t("toolhead_hint"), on: ace.toolhead_sensor === true, error: false,
      },
      {
        key: "printhead", label: this._t("path_printhead"), icon: "Printer3dNozzle",
        value: loaded >= 0 ? this._t("tool_loaded", { tool: this._toolLabel(loaded) }) : this._t("no_tool"),
        sub: temp, hint: this._t("head_hint"), on: loaded >= 0 && ace.toolhead_sensor !== false, error: false,
      },
    ];
  }

  _pathSegments(ace, steps) {
    const [slot, splitter, toolhead, head] = steps;
    let reach = -1;
    if (slot.on) reach = 0;
    if (splitter.on) reach = 1;
    if (toolhead.on) reach = 2;
    if (head.on) reach = 3;
    const segments = [0, 1, 2].map((i) => (reach >= i + 1 ? "full" : "empty"));
    if (!ace.toolchange_in_progress) return segments;
    switch (ace.toolchange_phase) {
      case "retract": return segments.map((seg) => (seg === "full" ? "draining" : seg));
      case "load": return segments.map((seg) => (seg === "full" ? seg : "filling"));
      case "purge": case "wipe": return ["full", "full", "full"];
      default: return segments;
    }
  }

  _busyStage(ace) {
    if (!ace.toolchange_in_progress) return null;
    return { heat: "printhead", cut: "printhead", retract: "splitter", load: "toolhead", purge: "printhead", wipe: "printhead" }[ace.toolchange_phase] || "slot";
  }

  _renderPath(ace) {
    const steps = this._pathSteps(ace);
    const segments = this._pathSegments(ace, steps);
    const busy = this._busyStage(ace);
    const fed = this._pathSlot(ace);
    const pathColor = fed ? slotColor(fed) : "#4caf50";
    const spools = [0, 1, 2, 3].map((tool) => {
      const slot = this._slots.find((s) => s.index === tool);
      return { present: !!slot && slot.status !== "empty", color: slot ? slotColor(slot) : "#757575", active: tool === this._currentTool };
    });
    const aceSvg = `<svg class="path-cfs" viewBox="0 0 52 36" role="img" aria-label="ACE">
        <rect class="cfs-body" x="1" y="5" width="50" height="30" rx="5"/>
        <rect class="cfs-lid" x="1" y="1" width="50" height="7" rx="3"/>
        ${spools.map((sp, i) => `<circle class="cfs-spool ${sp.present ? "" : "cfs-spool--empty"} ${sp.active ? "cfs-spool--active" : ""}"
            cx="${8.5 + i * 11.7}" cy="21" r="4.9" fill="${sp.present ? sp.color : "none"}"/>
          <circle class="cfs-hub" cx="${8.5 + i * 11.7}" cy="21" r="1.4"/>`).join("")}
      </svg>`;
    const html = steps.map((step, index) => {
      const cls = [`step--${step.key}`, step.on ? "step--on" : "", step.error ? "step--error" : "", busy === step.key ? "step--busy" : ""].join(" ");
      const iconHtml = step.key === "slot" ? aceSvg : icon(step.icon, step.key === "printhead" ? "icon--lg" : "");
      const dot = step.color ? `<span class="pdot" style="--slot-color:${step.color};--slot-outline:${colorOutline(step.color)}"></span>` : "";
      const link = index < steps.length - 1
        ? `<div class="link"><span class="tube tube--${segments[index]}"><span class="filament"></span></span></div>` : "";
      return `<div class="step ${cls}" title="${esc(step.hint)}">
          <div class="step-icon">${iconHtml}</div>
          <div class="step-body">
            <div class="step-label">${esc(step.label)}</div>
            <div class="step-value">${dot}<span class="step-text">${esc(step.value)}</span></div>
            ${step.sub ? `<div class="step-sub">${esc(step.sub)}</div>` : ""}
          </div>
        </div>${link}`;
    }).join("");
    return `<section class="path" style="--path-color:${pathColor};--path-outline:${colorOutline(pathColor)}">
        ${this._renderProgress(ace)}
        <div class="steps">${html}</div>
      </section>`;
  }

  /** One ACE unit as a K2-OpenHost CFS unit section (AceUnitGrid): header, tiles, dryer. */
  _renderUnit() {
    const unit = this._unit;
    const state = unit.connection_state;
    const temp = typeof unit.temp === "number" && unit.temp > 0 ? `${unit.temp} °C` : "-- °C";
    const device = [unit.model, unit.firmware ? `fw ${unit.firmware}` : "", unit.usb_port].filter(Boolean).join(" · ");
    return `<section class="unit ${this._unitConnected ? "" : "unit--offline"}">
        <header class="unit-header">
          <span class="unit-title">ACE 1</span>
          <span class="chip chip--xs chip--${this._connectionColor(state)}">${esc(this._state(state) || this._t("no_data"))}</span>
          <span class="unit-env" title="${esc(this._t("temp_hint"))}">${icon("Thermometer")} ${esc(temp)}</span>
        </header>
        ${device ? `<div class="unit-device" title="${esc(device)}">${esc(device)}</div>` : ""}
        <div class="slot-grid">${this._slots.map((slot) => this._renderTile(slot)).join("")}${this._renderExternal(this._ace)}</div>
        ${this._renderDryer()}
      </section>`;
  }

  /** The external spool (ace.external_spool, the tool after the last ACE slot) as AceUnitGrid's unit -1. */
  _renderExternal(ace) {
    const ext = ace.external_spool;
    if (!ext || typeof ext.tool !== "number") return "";
    // K2-OpenHost: the external spool is the EXT tile after the unit's slots.
    return this._renderTile({ ...ext, status: ext.status || "empty" }, true);
  }

  /** ace.spool_remaining of a tool: Klipper's estimate of the filament left (K2's rfid_percent). */
  _remaining(tool) {
    const entry = this._ace?.spool_remaining?.[String(tool)];
    return entry && typeof entry.percent === "number" ? entry : null;
  }

  /** One slot as a K2-OpenHost CFS tile (AceSlotCard), numbered 1-4; the external spool is "E". */
  _renderTile(slot, external = false) {
    const tool = external ? slot.tool : slot.index;
    const empty = slot.status === "empty";
    const active = external ? this._live.enabled === false && !empty : tool === this._currentTool;
    const feeding = !external && this._unit.feed_assist_slot === tool;
    const left = empty || external ? null : this._remaining(tool);
    const leftText = left ? `${this._t("left_of", { left: Math.round(left.remaining_m), total: Math.round(left.total_m), grams: left.remaining_g })}${left.source === "klipper" ? ` (${this._t("klipper_estimate")})` : ""}` : "";
    const color = slotColor(slot);
    const rfid = slot.rfid === true || slot.rfid === 1 || slot.rfid === 2;
    const source = rfid ? "src_rfid" : (slot.source === "library" || slot.filament_id ? "src_library" : "src_manual");
    const primary = empty ? this._t("empty") : (slot.material || this._t("not_set"));
    let secondary = this._t("no_filament");
    if (!empty) {
      const material = String(slot.material || "").toLowerCase();
      const profile = [slot.name, slot.custom_name, slot.brand].map((t) => String(t || "").trim())
        .find((t) => t && t.toLowerCase() !== material);
      const parts = [profile, slot.temp ? `${slot.temp} °C` : ""].filter(Boolean);
      secondary = parts.length ? parts.join(" · ") : this._t("assign");
    }
    const scanning = !external && !empty && this._scanning(tool);
    const status = scanning ? this._t("scanning") : feeding ? this._t("feeding") : (this._state(slot.status) || this._t("st_unknown"));
    const statusClass = feeding ? "tile-status--feeding" : (empty || slot.status === "ready" ? "" : "tile-status--warning");
    const action = external ? "" : active
      ? this._btn({ action: "unload", iconName: "Eject", title: this._t("unload_tool", { tool: this._toolLabel(tool) }), disabled: !this._canMove, busy: !!this._busy.unload, cls: "icon-btn--sm icon-btn--warning" })
      : this._btn({ action: "load", iconName: "Play", title: this._printing ? this._t("while_printing") : this._t("load", { tool: this._toolLabel(tool) }), disabled: !this._canMove || empty, busy: !!this._busy[`load_${tool}`], extra: `data-tool="${tool}"`, cls: "icon-btn--sm" });
    // K2-OpenHost tile: the remaining share is the coloured arc of the spool.
    const ring = empty ? "" : left
      ? `background:conic-gradient(${color} 0deg ${left.percent * 3.6}deg, rgba(128,128,128,0.28) ${left.percent * 3.6}deg 360deg)`
      : `background:${color}`;
    const leftM = left ? this._t("left_m", { m: left.remaining_m.toFixed(left.remaining_m < 10 ? 1 : 0) }) : "";
    const details = empty ? "" : [this._t(source), leftM].filter(Boolean).join(" · ");
    // mainsail-acepro AceSlotCard.remainingText: grams on their own line.
    const leftG = left && Number.isFinite(left.remaining_g) ? this._t("left_g", { g: Math.round(left.remaining_g) }) : "";
    const showStatus = scanning || feeding || (!empty && slot.status !== "ready");
    const statusText = status.charAt(0).toUpperCase() + status.slice(1);
    const extNote = external ? this._t(this._live.enabled === false ? "ext_in_use" : "ext_spare") : "";
    const tooltip = [this._toolLabel(tool), primary, secondary, statusText, details, leftText, extNote]
      .filter(Boolean).join("\n");
    return `<article class="tile ${active ? "tile--loaded" : ""} ${empty ? "tile--empty" : ""} ${feeding ? "tile--feeding" : ""}"
        style="--slot-color:${color};--slot-outline:${colorOutline(color)}" title="${esc(tooltip)}" aria-label="${esc(this._toolLabel(tool))}: ${esc(primary)}">
        <div class="tile-head">
          <span class="tile-badge">${external ? "EXT" : tool + 1}</span>
          ${active ? `<span class="tile-active" title="${esc(this._t("in_use"))}">${icon("Printer3dNozzle")}</span>` : ""}
          <span class="tile-actions">${action}${this._tileEditButtons(tool, external, empty, scanning)}</span>
        </div>
        <div class="tile-body">
          <div class="spool">
            <div class="spool-ring" style="${ring}"></div>
            <div class="spool-hole">${empty ? "" : left ? `<span class="spool-pct">${Math.round(left.percent)}%</span>` : '<span class="spool-core"></span>'}</div>
          </div>
          <div class="tile-text">
            <div class="tile-material">${esc(primary)}</div>
            <div class="tile-meta">${esc(secondary)}</div>
            ${leftG ? `<div class="tile-remaining">${esc(leftG)}</div>` : ""}
            ${showStatus || details ? `<div class="tile-details">${showStatus ? `<span class="tile-status ${statusClass}">${esc(statusText)}</span>${details ? " · " : ""}` : ""}${esc(details)}</div>` : ""}
          </div>
        </div>
      </article>`;
  }

  _tileEditButtons(tool, external, empty, scanning) {
    const locked = this._editLocked(tool, external);
    let html = this._btn({ action: "edit", iconName: "Pencil", title: locked && this._printing ? this._t("edit_locked") : this._t("edit_slot"),
      disabled: locked, extra: `data-tool="${tool}" data-ext="${external ? 1 : 0}"`, cls: "icon-btn--sm" });
    if (!external && !empty && this._scanSupported) {
      html += this._btn({ action: "scan", iconName: "Refresh", title: this._printing ? this._t("while_printing") : this._t("rescan", { tool: this._toolLabel(tool) }),
        disabled: !this._canScan, busy: scanning, extra: `data-tool="${tool}"`, cls: "icon-btn--sm" });
    }
    return html;
  }

  /** AceDryer with the ACE_DRY presets as buttons; the gentlest preset for the loaded spools is filled. */
  _renderDryer() {
    const unit = this._unit;
    const dryer = unit.dryer_status || {};
    const status = String(dryer.status || "").toLowerCase();
    const drying = status === "drying";
    const error = !drying && !["", "stop", "stopped", "idle", "unknown"].includes(status);
    const canUse = this._online && this._unitConnected;
    let chip = this._t("dryer_idle");
    if (error) chip = this._t("dryer_error", { status: dryer.status });
    else if (drying) {
      // remain_time is in seconds (OpenACE / driver)
      const left = formatDuration(Number(dryer.remain_time) || 0);
      const temp = typeof unit.temp === "number" && unit.temp > 0 ? `${unit.temp}/` : "";
      chip = `${temp}${dryer.target_temp ?? "?"}°C · ${this._t("dryer_left", { left })}`;
    }
    const maxTemp = Number(unit.max_dryer_temperature) || 65;
    const materials = this._slots.filter((s) => s.status !== "empty").map((s) => s.material);
    const suggested = materials.map(presetFor).filter(Boolean).sort((a, b) => a.temp - b.temp)[0] || null;
    const controls = drying
      ? `<button class="text-btn text-btn--error" data-action="dry-stop" ${canUse ? "" : "disabled"}>${esc(this._t("dry_stop"))}</button>`
      : `<span class="presets">${DRY_PRESETS.map((p) => `<button class="preset ${suggested?.id === p.id ? "preset--suggested" : ""} ${this._busy.dry ? "busy" : ""}"
            data-action="dry" data-material="${p.id}" ${canUse && p.temp <= maxTemp ? "" : "disabled"}
            title="${esc(`${p.temp} °C · ${formatMinutes(p.minutes)}${suggested?.id === p.id ? ` · ${this._t("dry_for_unit")}` : ""}`)}">${p.id}</button>`).join("")}</span>`;
    return `<div class="dryer">
        <span class="dryer-label ${drying ? "dryer-label--on" : ""} ${error ? "dryer-label--error" : ""}">${icon("Fan", drying ? "spin" : "")}${esc(this._t("dryer"))}</span>
        <span class="chip chip--xs ${drying ? "chip--warning pulse" : ""} ${error ? "chip--error" : ""}">${esc(chip)}</span>
        ${controls}
      </div>`;
  }

  /** ace.print_mapping (driver 8551655+): the slot each tool of the print got, and why. */
  _renderMapping(ace) {
    const mapping = ace.print_mapping;
    const rows = mapping?.tools;
    if (!Array.isArray(rows) || !rows.length) return "";
    return `<section class="framed">
        <header class="framed-header">${icon("SwapHorizontal", "icon--primary")}<span>${esc(this._t("print_mapping"))}</span>
          ${mapping.filename ? `<span class="framed-note" title="${esc(mapping.filename)}">${esc(mapping.filename)}</span>` : ""}
        </header>
        ${rows.map((row) => {
          const slot = typeof row.slot === "number" ? row.slot : null;
          const blocked = row.source === "blocked";
          const sourceCls = blocked ? "chip--error" : row.source === "replaced" ? "chip--warning" : "";
          return `<div class="map-row ${blocked ? "map-row--blocked" : ""}">
            <span class="chain-step"><span class="dot" style="background:${safeColor(row.color)}"></span>T${esc(row.tool)} · ${esc(row.material || "?")}</span>
            ${icon("ArrowRightThin")}
            <span class="chain-step"><span class="dot" style="background:${safeColor(row.slot_color)}"></span>${slot === null ? "?" : esc(this._toolLabel(slot))}${row.slot_material ? ` · ${esc(row.slot_material)}` : ""}</span>
            <span class="chip chip--xs ${sourceCls}">${esc(this._t(`m_${row.source}`))}</span>
            ${row.color_differs ? `<span class="warn" title="${esc(this._t("color_differs"))}">${icon("Alert")}</span>` : ""}
            ${row.reason ? `<div class="map-reason">${esc(row.reason)}</div>` : ""}
          </div>`;
        }).join("")}
      </section>`;
  }

  _step(tool) {
    const slot = this._slot(tool);
    const loaded = tool === this._currentTool;
    return `<span class="chain-step ${loaded ? "chain-step--loaded" : ""}" title="${esc(slot ? this._slotMaterial(slot) : "")}">
        <span class="dot" style="background:${slot ? slotColor(slot) : "#888888"}"></span>${esc(this._toolLabel(tool))}
        ${loaded ? `<span class="inuse">${esc(this._t("in_use"))}</span>` : ""}</span>`;
  }

  _chain(tools) {
    return `<div class="chain">${tools.map((t) => this._step(t)).join(icon("ArrowRightThin"))}</div>`;
  }

  /** AceRunoutGroups (read only): the active sequence and the groups of identical spools. */
  _renderRunout(ace) {
    if (ace.endless_spool_enabled !== true || !Array.isArray(ace.runout_order)) return "";
    const sequence = Array.isArray(ace.runout?.sequence) ? ace.runout.sequence : [];
    const groups = Array.isArray(ace.runout_groups) ? ace.runout_groups : [];
    const activeGroup = sequence.length ? groups.find((g) => sequence.every((t) => (g.slots || []).includes(t))) : null;
    let content = "";
    if (!sequence.length && !groups.length) content = `<div class="caption">${esc(this._t("no_groups"))}</div>`;
    if (sequence.length && !activeGroup) {
      content += `<div class="group group--active"><div class="group-head">${esc(this._t("sequence"))}</div>${this._chain(sequence)}</div>`;
    }
    for (const group of groups) {
      const slots = group.slots || [];
      content += `<div class="group ${group === activeGroup ? "group--active" : ""}">
          <div class="group-head"><span class="dot" style="background:${safeColor(group.color)}"></span>${esc(group.material)}
            ${group === activeGroup ? `<span class="inuse">${esc(this._t("group_active"))}</span>` : ""}
            <span class="group-note">${esc(this._t("spools", { n: slots.length }))} · ${esc(this._t(group.strategy === "manual_order" ? "custom_order" : "slot_order"))}</span>
          </div>
          ${this._chain(slots)}
        </div>`;
    }
    return `<section class="framed">
        <header class="framed-header">${icon("SwapHorizontal", "icon--primary")}<span>${esc(this._t("runout_swap"))}</span><span class="framed-note">Auto</span></header>
        ${content}
      </section>`;
  }

  // ------------------------------------------------- slot filament dialog
  // Port of K2-OpenHost's slot dialog (and Mainsail AceSlotDialog): a library
  // profile with this spool's colour (ACE_SLOT_ASSIGN), or a manual profile
  // (ACE_SET_SLOT). Slot n is tool T(n-1); the external spool is slot 5.

  /** Library from acepro_sv08/library, user profiles first (null until loaded). */
  _library() {
    return Array.isArray(this._library_) ? this._library_ : null;
  }

  async _loadLibrary(refresh = false) {
    if (!this._hass?.connection || this._libraryLoading) return;
    const hadLibrary = !!this._library();
    this._libraryLoading = true;
    this._libraryError = null;
    try {
      const message = { type: `${DOMAIN}/library`, refresh };
      const entryId = this._config.entry_id || this._live?.entry_id;
      if (entryId) message.entry_id = entryId;
      const result = await this._hass.connection.sendMessagePromise(message);
      this._library_ = (result?.filaments || []).filter((f) => f && f.id);
    } catch (err) {
      this._libraryError = err?.message || String(err);
    } finally {
      this._libraryLoading = false;
    }
    // The first load sets the dialog up again so the slot is matched against
    // the library; a refresh only redraws the list, keeping what was picked.
    if (this._edit && this._dlg?.open && hadLibrary) this._renderDialogList();
    else if (this._edit && this._dlg?.open) this._openDialog(this._edit.tool, this._edit.external, false);
  }

  _validColor(value) {
    const text = String(value || "").trim();
    if (/^#[0-9a-f]{6}$/i.test(text)) return text.toUpperCase();
    if (/^[0-9a-f]{6}$/i.test(text)) return `#${text.toUpperCase()}`;
    return null;
  }

  _matchProfile(slot, library) {
    if (!library || !slot) return null;
    if (slot.filament_id) {
      const byId = library.find((f) => f.id === String(slot.filament_id).toUpperCase());
      if (byId) return byId;
    }
    if (slot.status === "empty") return null;
    const candidates = library.filter((f) => (!slot.brand || f.brand === slot.brand)
      && (!slot.material || f.material === slot.material) && (!slot.name || f.name === slot.name));
    return candidates.length === 1 ? candidates[0] : null;
  }

  _dialogSlot() {
    const e = this._edit;
    if (!e || !this._ace) return null;
    if (!e.external) return this._slot(e.tool);
    const ext = this._ace.external_spool;
    return ext && typeof ext.tool === "number" ? { ...ext, status: ext.status || "empty" } : null;
  }

  _openDialog(tool, external, load = true) {
    if (!this._dlg) return;
    if (load) this._loadLibrary();
    this._edit = { tool, external };
    const slot = this._dialogSlot();
    if (!slot) { this._edit = null; return; }
    const library = this._library();
    const match = this._matchProfile(slot, library);
    const empty = slot.status === "empty";
    const color = (!empty && this._validColor(rgbHex(slot.color))) || this._validColor(match?.color) || "#808080";
    const temp = Number(slot.temp);
    this._edit = {
      tool,
      external,
      tab: (slot.source === "manual" && !slot.filament_id && !empty) || (library && !library.length) ? "manual" : "library",
      brand: match?.brand || "",
      material: match?.material || "",
      search: "",
      selectedId: match?.id || null,
      color,
      m_material: !empty && slot.material ? slot.material : "PLA",
      m_color: color,
      m_temp: Number.isInteger(temp) && temp >= 1 && temp <= 300 ? String(temp) : "",
      m_preset: slot.custom_name || "",
    };
    this._renderDialog();
    if (!this._dlg.open) this._dlg.showModal();
  }

  _slotNumber(e) {
    return e.external ? 5 : e.tool + 1;
  }

  _slotLabel(e) {
    return e.external ? this._t("ext_label") : this._t("slot_label", { n: e.tool + 1 });
  }

  _matchingProfiles(library) {
    const e = this._edit;
    const needle = e.search.trim().toLowerCase();
    return (library || []).filter((f) => {
      if (e.brand && f.brand !== e.brand) return false;
      if (e.material && f.material !== e.material) return false;
      if (needle && !`${f.name} ${f.brand} ${f.material} ${f.id}`.toLowerCase().includes(needle)) return false;
      return true;
    });
  }

  _onInput(event, isChange = false) {
    const field = event.target?.dataset?.field;
    if (!field || !this._edit) return;
    const e = this._edit;
    const value = event.target.value;
    const library = this._library();
    switch (field) {
      case "brand":
        e.brand = value;
        if (e.selectedId && e.brand && library?.find((f) => f.id === e.selectedId)?.brand !== e.brand) e.selectedId = null;
        this._renderDialog();
        break;
      case "material":
        e.material = value;
        if (e.selectedId && e.material && library?.find((f) => f.id === e.selectedId)?.material !== e.material) e.selectedId = null;
        this._renderDialog();
        break;
      case "search":
        e.search = value;
        this._renderDialogList();
        break;
      case "color":
      case "m_color": {
        e[field] = this._validColor(value) || e[field];
        const hex = this._dlg.querySelector(`[data-field="${field}_hex"]`);
        if (hex) hex.value = e[field];
        this._renderDialogStatus();
        break;
      }
      case "color_hex":
      case "m_color_hex": {
        const key = field.replace("_hex", "");
        const color = this._validColor(value);
        if (color) {
          e[key] = color;
          const picker = this._dlg.querySelector(`[data-field="${key}"]`);
          if (picker) picker.value = color.toLowerCase();
        }
        if (isChange) event.target.value = e[key];
        this._renderDialogStatus();
        break;
      }
      default:
        e[field] = value;
        this._renderDialogStatus();
        break;
    }
  }

  _pickProfile(id) {
    const profile = this._library()?.find((f) => f.id === id);
    if (!profile || !this._edit) return;
    const slot = this._dialogSlot();
    this._edit.selectedId = id;
    this._edit.brand = profile.brand || "";
    this._edit.material = profile.material || "";
    // An empty slot takes the profile's colour; a spool keeps its own.
    if ((!slot || slot.status === "empty") && this._validColor(profile.color)) this._edit.color = this._validColor(profile.color);
    this._renderDialog();
  }

  _manualValid() {
    const e = this._edit;
    const temp = Number(e.m_temp);
    return !!e.m_material.trim() && !!this._validColor(e.m_color) && Number.isInteger(temp) && temp >= 1 && temp <= 300;
  }

  _canSaveDialog() {
    const e = this._edit;
    if (!e || !this._dialogSlot() || this._editLocked(e.tool, e.external)) return false;
    if (e.tab === "library") return !!e.selectedId && !!this._validColor(e.color);
    return this._manualValid();
  }

  _saveDialog() {
    if (!this._canSaveDialog()) return;
    const e = this._edit;
    const slot = this._slotNumber(e);
    if (e.tab === "library") {
      const color = this._validColor(e.color);
      this._call("assign_slot", { slot, filament_id: e.selectedId, color },
        `ACE_SLOT_ASSIGN T=${e.tool} ID=${e.selectedId}`, `edit_${e.tool}`);
    } else {
      const data = { slot, material: e.m_material.trim().toUpperCase(), color: this._validColor(e.m_color), temp: Number(e.m_temp) };
      if (e.m_preset.trim()) data.preset = e.m_preset.trim();
      this._call("set_slot", data, `ACE_SET_SLOT T=${e.tool} MATERIAL=${data.material} TEMP=${data.temp}`, `edit_${e.tool}`);
    }
    this._dlg.close();
  }

  /** "Segna vuoto": not on the loaded slot (AceSlotDialog markEmpty). */
  _canClearDialogSlot() {
    const e = this._edit;
    const slot = this._dialogSlot();
    if (!e || !slot || slot.status === "empty" || this._editLocked(e.tool, e.external)) return false;
    return e.external || e.tool !== this._currentTool;
  }

  _clearDialogSlot() {
    if (!this._canClearDialogSlot()) return;
    const e = this._edit;
    const slot = this._slotNumber(e);
    const tool = e.tool;
    this._dlg.close();
    this._ask(this._t("confirm_clear", { tool: this._toolLabel(tool) }), "clear_slot", { slot }, `ACE_SET_SLOT T=${tool} EMPTY=1`, `edit_${tool}`);
  }

  _renderDialog() {
    if (!this._dlg || !this._edit) return;
    const slot = this._dialogSlot();
    if (!slot) { this._dlg.close(); return; }
    const e = this._edit;
    const head = `<header class="dlg-head">
        ${icon("PackageVariantClosed", "dlg-icon")}
        <div class="dlg-heading"><div>${esc(this._t("dlg_edit"))}</div><div class="dlg-sub">${esc(this._slotLabel(e))}</div></div>
        ${this._btn({ action: "dlg-close", iconName: "Close", title: this._t("close") })}
      </header>`;
    const clear = this._canClearDialogSlot()
      ? `<button class="text-btn text-btn--danger" data-action="dlg-clear">${icon("Eraser")}${esc(this._t("clear_slot"))}</button>` : "";
    const reread = !e.external && slot.status !== "empty" && this._scanSupported
      ? `<button class="text-btn" data-action="dlg-reread" ${this._canScan ? "" : "disabled"}>${icon("NfcVariant")}${esc(this._t("reread_btn"))}</button>` : "";
    this._dlg.innerHTML = `${head}<div class="dlg-body">${this._renderEditor(slot)}</div>
      <footer class="dlg-actions">${clear}${reread}<span class="spacer"></span>
        <button class="text-btn" data-action="dlg-close">${esc(this._t("cancel"))}</button>
        <button class="text-btn text-btn--primary" data-action="dlg-save">${icon("ContentSave")}${esc(this._t("save"))}</button></footer>`;
    this._renderDialogList();
    this._renderDialogStatus();
  }

  _renderEditor(slot) {
    const e = this._edit;
    const library = this._library();
    const tabs = `<div class="dlg-tabs" role="tablist">
        ${["library", "manual"].map((tab) => `<button class="dlg-tab ${e.tab === tab ? "dlg-tab--on" : ""}" role="tab"
          aria-selected="${e.tab === tab}" data-action="dlg-tab" data-tab="${tab}">${esc(this._t(`tab_${tab}`))}</button>`).join("")}
      </div>`;
    const color = slotColor(slot);
    const what = [this._slotMaterial(slot), slot.name || slot.brand, slot.temp ? `${slot.temp} °C` : ""].filter(Boolean).join(" · ");
    const current = `<div class="dlg-label">${esc(this._t("current"))}</div>
      <div class="dlg-current"><span class="pdot" style="--slot-color:${color};--slot-outline:${colorOutline(color)}"></span>
        <span>${esc(slot.status === "empty" ? this._t("empty") : what || this._t("not_set"))}</span></div>`;
    let pane;
    if (e.tab === "library") {
      if (!library) {
        pane = this._libraryError
          ? `<div class="alert alert--warning">${esc(this._t("no_library", { error: this._libraryError }))}</div>`
          : `<div class="notice">${esc(this._t("loading_library"))}</div>`;
      } else {
        const brands = [...new Set(library.map((f) => f.brand).filter(Boolean))].sort((a, b) => a.localeCompare(b));
        const materials = [...new Set(library.filter((f) => !e.brand || f.brand === e.brand).map((f) => f.material).filter(Boolean))]
          .sort((a, b) => a.localeCompare(b));
        const opt = (values, selected) => `<option value="">${esc(this._t("all"))}</option>`
          + values.map((v) => `<option value="${esc(v)}" ${v === selected ? "selected" : ""}>${esc(v)}</option>`).join("");
        pane = `<div class="dlg-grid">
            <label class="field"><span>${esc(this._t("brand"))}</span><select data-field="brand">${opt(brands, e.brand)}</select></label>
            <label class="field"><span>${esc(this._t("material"))}</span><select data-field="material">${opt(materials, e.material)}</select></label>
          </div>
          <label class="field field--search">${icon("Magnify")}<input type="search" data-field="search" value="${esc(e.search)}"
            placeholder="${esc(this._t("search"))}" autocomplete="off"></label>
          <div class="dlg-hint dlg-count"></div>
          <div class="plist" role="listbox"></div>
          <div class="dlg-grid dlg-color">
            <label class="field"><span>${esc(this._t("color_spool"))}</span>
              <span class="color-row"><input type="color" data-field="color" value="${esc(e.color.toLowerCase())}">
              <input type="text" data-field="color_hex" value="${esc(e.color)}" maxlength="7" spellcheck="false"></span></label>
          </div>
          <p class="dlg-hint">${icon("InformationOutline")} ${esc(this._t("library_note"))}</p>`;
      }
    } else {
      const known = [...new Set((library || []).map((f) => f.material).filter(Boolean))].sort();
      pane = `<datalist id="acesv08-materials">${known.map((m) => `<option value="${esc(m)}"></option>`).join("")}</datalist>
        <div class="dlg-grid">
          <label class="field"><span>${esc(this._t("material"))} *</span><input type="text" data-field="m_material" list="acesv08-materials"
            value="${esc(e.m_material)}" autocomplete="off" spellcheck="false"></label>
          <label class="field"><span>${esc(this._t("color_spool"))} *</span>
            <span class="color-row"><input type="color" data-field="m_color" value="${esc(e.m_color.toLowerCase())}">
            <input type="text" data-field="m_color_hex" value="${esc(e.m_color)}" maxlength="7" spellcheck="false"></span></label>
          <label class="field"><span>${esc(this._t("temp_field"))} *</span><input type="number" data-field="m_temp" min="1" max="300" step="1"
            value="${esc(e.m_temp)}"></label>
          <label class="field"><span>${esc(this._t("preset_field"))}</span><input type="text" data-field="m_preset" value="${esc(e.m_preset)}"></label>
        </div>
        <p class="dlg-hint">${icon("InformationOutline")} ${esc(this._t("manual_note"))}</p>`;
    }
    return `${tabs}<div class="dlg-pane">${pane}</div>${current}`;
  }

  _renderDialogList() {
    const list = this._dlg?.querySelector(".plist");
    if (!list || !this._edit) return;
    const items = this._matchingProfiles(this._library());
    const count = this._dlg.querySelector(".dlg-count");
    if (count) count.textContent = this._t("profiles_count", { n: items.length });
    if (!items.length) { list.innerHTML = `<div class="plist-empty">${esc(this._t("no_profiles"))}</div>`; return; }
    list.innerHTML = items.slice(0, 200).map((f) => {
      const color = this._validColor(f.color) || "#808080";
      const selected = f.id === this._edit.selectedId;
      const detail = [f.brand || this._t("generic"), f.material, f.target_temp ? `${f.target_temp} °C` : "", f.system ? this._t("system_profile") : "", f.id]
        .filter(Boolean).join(" · ");
      return `<button class="prow ${selected ? "prow--on" : ""}" role="option" aria-selected="${selected}" data-action="dlg-pick" data-id="${esc(f.id)}">
          <span class="pdot" style="--slot-color:${color};--slot-outline:${colorOutline(color)}"></span>
          <span class="prow-text"><span class="prow-name">${esc(f.name || f.id)}</span><span class="prow-detail">${esc(detail)}</span></span>
        </button>`;
    }).join("");
    list.querySelector(".prow--on")?.scrollIntoView({ block: "nearest" });
  }

  _renderDialogStatus() {
    const save = this._dlg?.querySelector('[data-action="dlg-save"]');
    if (save) save.disabled = !this._canSaveDialog();
  }

  _renderConfirm() {
    return `<div class="overlay" role="dialog" aria-modal="true">
        <div class="dialog">
          <div class="dialog-text">${esc(this._confirmAction.text)}</div>
          <code class="dialog-cmd">${esc(this._confirmAction.gcode)}</code>
          <div class="dialog-actions">
            <button class="text-btn" data-action="confirm-no">${esc(this._t("cancel"))}</button>
            <button class="text-btn text-btn--primary" data-action="confirm-yes">${esc(this._t("confirm"))}</button>
          </div>
        </div>
      </div>`;
  }
}

const STYLE = `
:host {
  --c-primary: var(--primary-color, #03a9f4);
  --c-success: var(--success-color, #4caf50);
  --c-warning: var(--warning-color, #ff9800);
  --c-error: var(--error-color, #f44336);
  --c-info: var(--info-color, #039be5);
  --c-line: rgba(128, 128, 128, 0.3);
  display: block;
}
ha-card { position: relative; overflow: hidden; }
.wrap { padding: 12px 16px 16px; color: var(--primary-text-color); }
.icon { width: 18px; height: 18px; fill: currentColor; flex: 0 0 auto; vertical-align: middle; }
.icon--primary { fill: var(--c-primary); }
.head { display: flex; align-items: center; gap: 8px; min-height: 40px; }
.head-icon { width: 24px; height: 24px; opacity: 0.85; }
.head-title { font-size: 1.15rem; font-weight: 500; flex: 1 1 auto; }
.head-actions { display: inline-flex; align-items: center; gap: 2px; }
.icon-btn {
  display: inline-flex; align-items: center; justify-content: center; width: 38px; height: 38px;
  padding: 0; border: 0; border-radius: 50%; background: transparent; color: inherit; cursor: pointer;
}
.icon-btn .icon { width: 22px; height: 22px; }
.icon-btn--sm { width: 32px; height: 32px; }
.icon-btn--sm .icon { width: 18px; height: 18px; }
.icon-btn--primary { color: var(--c-primary); }
.icon-btn--warning { color: var(--c-warning); }
.icon-btn:hover:not([disabled]) { background: rgba(128, 128, 128, 0.15); }
button[disabled] { opacity: 0.35; cursor: default; }
.busy { animation: pulse 1s ease-in-out infinite; }
.pulse { animation: pulse 2s ease-in-out infinite; }
@keyframes pulse { 50% { opacity: 0.55; } }
.menu-anchor { position: relative; }
.menu {
  position: absolute; right: 0; top: 40px; z-index: 5; width: 300px; max-width: 80vw; padding: 6px 0;
  border-radius: 10px; background: var(--card-background-color, #1c1c1c);
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.45); border: 1px solid var(--c-line);
}
.menu-header { padding: 6px 14px; font-size: 0.75rem; font-weight: 600; opacity: 0.7; text-transform: uppercase; }
.menu-item {
  display: flex; align-items: center; gap: 12px; width: 100%; padding: 8px 14px; border: 0;
  background: transparent; color: inherit; font: inherit; font-size: 0.88rem; text-align: left; cursor: pointer;
}
.menu-text { display: flex; flex-direction: column; flex: 1 1 auto; min-width: 0; }
.menu-text small { font-size: 0.72rem; opacity: 0.65; line-height: 1.3; }
.menu-item:hover:not([disabled]) { background: rgba(128, 128, 128, 0.12); }
.menu-version { padding: 8px 14px 4px; font-size: 0.72rem; opacity: 0.6; border-top: 1px solid var(--c-line); margin-top: 4px; }
.switch { position: relative; width: 34px; height: 14px; border-radius: 7px; background: rgba(128, 128, 128, 0.5); flex: 0 0 auto; }
.switch::after {
  content: ""; position: absolute; top: -3px; left: -2px; width: 20px; height: 20px; border-radius: 50%;
  background: #bdbdbd; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.4); transition: left 0.15s;
}
.switch--on { background: color-mix(in srgb, var(--c-primary) 50%, transparent); }
.switch--on::after { left: 16px; background: var(--c-primary); }
.chips { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 4px; }
.chip {
  display: inline-flex; align-items: center; gap: 4px; min-height: 24px; padding: 0 10px; border-radius: 12px;
  border: 1px solid rgba(128, 128, 128, 0.5); font-size: 0.78rem; white-space: nowrap; box-sizing: border-box;
}
.chip--wrap { white-space: normal; padding: 2px 10px; }
.chip .icon { width: 15px; height: 15px; }
.chip--success { color: var(--c-success); border-color: var(--c-success); }
.chip--warning { color: var(--c-warning); border-color: var(--c-warning); }
.chip--error { color: var(--c-error); border-color: var(--c-error); }
.chip--primary { color: var(--c-primary); border-color: var(--c-primary); }
.chip--xs { min-height: 18px; font-size: 0.68rem; padding: 0 6px; }
.alert { margin: 6px 0; padding: 8px 12px; border-radius: 8px; font-size: 0.85rem; }
.alert--info { background: color-mix(in srgb, var(--c-info) 15%, transparent); color: var(--c-info); }
.notice { display: flex; align-items: center; gap: 8px; padding: 12px 0; opacity: 0.8; }
.operation {
  display: flex; align-items: center; gap: 8px; margin-top: 10px; padding: 6px 10px; border-radius: 8px;
  background: rgba(128, 128, 128, 0.12); font-size: 0.82rem; font-weight: 700;
}
.spinner { width: 12px; height: 12px; border-radius: 50%; border: 2px solid var(--c-info); border-right-color: transparent; animation: spin 0.8s linear infinite; }
.spin { animation: spin 2s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }

/* Filament path: K2-OpenHost .path, ACE -> splitter -> toolhead sensor -> printhead. */
.path { container-type: inline-size; margin-top: 12px; padding: 10px; border: 1px solid var(--c-line); border-radius: 12px; background: rgba(128, 128, 128, 0.05); }
.path .operation { margin: 0 0 8px; }
.steps { display: flex; flex-direction: column; align-items: stretch; }
.step {
  display: flex; align-items: center; gap: 12px; min-width: 0; padding: 8px 10px;
  border: 1px solid var(--c-line); border-radius: 10px; background: rgba(128, 128, 128, 0.08);
}
.step--on { border-color: var(--c-success); box-shadow: inset 0 0 0 1px var(--c-success); }
.step--error { border-color: var(--c-error); box-shadow: inset 0 0 0 1px var(--c-error); }
.step--busy { border-color: var(--c-info); animation: step-pulse 1.4s ease-in-out infinite; }
@keyframes step-pulse {
  0%, 100% { box-shadow: inset 0 0 0 1px var(--c-info); }
  50% { box-shadow: inset 0 0 0 1px var(--c-info), 0 0 0 3px rgba(128, 128, 128, 0.25); }
}
.step-icon { display: flex; flex: 0 0 52px; align-items: center; justify-content: center; height: 36px; opacity: 0.7; }
.step-icon .icon { width: 24px; height: 24px; }
.step-icon .icon--lg { width: 30px; height: 30px; }
.step--on .step-icon, .step--slot .step-icon { opacity: 1; }
.step--on.step--splitter .icon, .step--on.step--toolhead .icon { fill: var(--c-success); }
.step--on.step--printhead .icon {
  fill: var(--path-color);
  filter: drop-shadow(0 0 1px var(--path-outline, transparent)) drop-shadow(0 0 1px var(--path-outline, transparent));
}
.step--error.step--printhead .icon { fill: var(--c-error); }
.path-cfs { width: 52px; height: 36px; overflow: visible; }
.cfs-body { fill: rgba(128, 128, 128, 0.22); stroke: rgba(160, 160, 160, 0.75); stroke-width: 1.5; }
.cfs-lid { fill: rgba(160, 160, 160, 0.45); }
.cfs-spool { stroke: rgba(255, 255, 255, 0.5); stroke-width: 1; }
.cfs-spool--empty { stroke: rgba(160, 160, 160, 0.7); stroke-dasharray: 2 1.5; }
.cfs-spool--active { stroke: var(--c-success); stroke-width: 2.4; }
.cfs-hub { fill: rgba(20, 20, 20, 0.85); }
.step-body { display: grid; flex: 1 1 auto; grid-template-columns: auto minmax(0, 1fr); align-items: center; column-gap: 12px; min-width: 0; }
.step-label { grid-row: 1 / span 2; font-size: 0.68rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; opacity: 0.75; }
.step-value { display: flex; align-items: center; justify-content: flex-end; gap: 6px; min-width: 0; font-size: 0.9rem; font-weight: 700; }
.step-text { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.step-sub { grid-column: 2; overflow: hidden; font-size: 0.74rem; text-align: right; text-overflow: ellipsis; white-space: nowrap; opacity: 0.75; }
.link { display: flex; align-items: stretch; height: 24px; padding-left: 30px; }
.tube {
  position: relative; width: 12px; height: 100%; overflow: hidden; border-radius: 6px;
  background: linear-gradient(90deg, rgba(128,128,128,0.1), rgba(255,255,255,0.22) 45%, rgba(128,128,128,0.1));
  box-shadow: inset 0 0 0 1px rgba(160, 160, 160, 0.55);
}
.filament {
  position: absolute; top: 0; left: 50%; width: 4px; height: 0; border-radius: 2px; background: var(--path-color);
  box-shadow: 0 0 0 1px var(--path-outline, transparent); transform: translateX(-50%);
}
.tube--full .filament { height: 100%; }
.tube--filling .filament { animation: fill-v 1.4s ease-in-out infinite; }
.tube--draining .filament { animation: drain-v 1.4s ease-in-out infinite; }
@keyframes fill-v { from { height: 0; } to { height: 100%; } }
@keyframes drain-v { from { height: 100%; } to { height: 0; } }
@keyframes fill-h { from { width: 0; } to { width: 100%; } }
@keyframes drain-h { from { width: 100%; } to { width: 0; } }
@container (min-width: 560px) {
  .steps { flex-direction: row; }
  .step { flex: 1 1 0; flex-direction: column; align-items: flex-start; gap: 6px; min-height: 96px; }
  .step-icon { flex-basis: auto; justify-content: flex-start; height: 42px; }
  .path-cfs { width: 60px; height: 42px; }
  .step-body { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; width: 100%; }
  .step-value { justify-content: flex-start; max-width: 100%; }
  .step-sub { max-width: 100%; text-align: left; }
  .link { align-items: center; justify-content: center; width: 36px; height: auto; padding-left: 0; }
  .tube { width: 100%; height: 12px; background: linear-gradient(180deg, rgba(128,128,128,0.1), rgba(255,255,255,0.22) 45%, rgba(128,128,128,0.1)); }
  .filament { top: 50%; left: 0; width: 0; height: 4px; transform: translateY(-50%); }
  .tube--full .filament { width: 100%; height: 4px; }
  .tube--filling .filament { height: 4px; animation-name: fill-h; }
  .tube--draining .filament { height: 4px; animation-name: drain-h; }
}


/* The ACE unit: K2-OpenHost .cfs-unit, as AceUnitGrid. */
.unit { container-type: inline-size; min-width: 0; margin-top: 10px; padding: 8px; border: 1px solid rgba(128, 128, 128, 0.26); border-radius: 12px; }
.unit--offline { border-style: dashed; }
.unit--offline .slot-grid { opacity: 0.55; }
.unit-header { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; min-height: 20px; margin: 0 2px 6px; }
.unit-title { font-size: 0.85rem; font-weight: 700; letter-spacing: 0.02em; }
.unit-env { display: inline-flex; align-items: center; gap: 2px; margin-left: auto; font-size: 0.76rem; opacity: 0.85; white-space: nowrap; }
.unit-env .icon { width: 14px; height: 14px; }
.unit-device { margin: -4px 2px 6px; overflow: hidden; font-size: 0.72rem; opacity: 0.6; text-overflow: ellipsis; white-space: nowrap; }
.slot-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(148px, 1fr)); gap: 6px; }

/* Slot tiles: K2-OpenHost .tile, compact, the whole ACE fits in one row on a wide card. */
.tile {
  position: relative; display: flex; flex-direction: column; gap: 4px; min-width: 0; padding: 7px 6px 7px 8px;
  overflow: hidden; border: 1px solid var(--c-line); border-radius: 9px; background: rgba(128, 128, 128, 0.06);
}
.tile::before {
  content: ""; position: absolute; inset: 0 0 auto 0; height: 3px; background: var(--slot-color);
  box-shadow: inset 0 -1px 0 var(--slot-outline, transparent);
}
.tile--empty { border-style: dashed; background: transparent; }
.tile--empty::before { background: transparent; }
.tile--empty .tile-text { opacity: 0.6; }
.tile--loaded { border-color: var(--c-primary); box-shadow: inset 0 0 0 1px var(--c-primary); }
.tile-head { display: flex; align-items: center; gap: 4px; min-height: 24px; }
.tile-badge {
  display: inline-flex; align-items: center; justify-content: center; min-width: 18px; height: 18px; padding: 0 5px;
  border-radius: 9px; background: rgba(128, 128, 128, 0.22); font-size: 0.68rem; font-weight: 700;
}
/* Loaded slot: a nozzle mark, the tile border already says it is in use. */
.tile-active { display: inline-flex; align-items: center; justify-content: center; width: 18px; height: 18px;
  border-radius: 9px; background: var(--c-primary); color: #fff; flex: 0 0 auto; }
.tile-active .icon { width: 13px; height: 13px; }
.tile-actions { display: inline-flex; margin: -4px -4px -4px auto; }
.tile-actions .icon-btn--sm { width: 28px; height: 28px; }
.tile-actions .icon-btn--sm .icon { width: 17px; height: 17px; }
@media (pointer: coarse) { .tile-actions .icon-btn--sm { width: 34px; height: 34px; } }
.tile-body { display: flex; align-items: center; gap: 8px; min-width: 0; }
.spool { position: relative; flex: 0 0 auto; width: 40px; height: 40px; }
.spool-ring, .spool-hole { position: absolute; border-radius: 50%; }
.spool-ring { inset: 0; border: 2px dashed rgba(128, 128, 128, 0.5); box-sizing: border-box; }
.tile:not(.tile--empty) .spool-ring {
  border: 0;
  box-shadow: 0 1px 5px rgba(0,0,0,0.35), inset 0 0 0 1px rgba(255,255,255,0.18), 0 0 0 2px var(--slot-outline, transparent);
}
/* Feed assist on this slot: a light sector turns on the spool (kept with reduced motion, as Mainsail). */
.tile--feeding .spool-ring::after {
  content: ""; position: absolute; inset: 0; border-radius: 50%;
  background: conic-gradient(transparent 0deg 320deg, rgba(255, 255, 255, 0.35) 320deg 360deg);
  animation: spool-spin 3s linear infinite;
}
@keyframes spool-spin { to { transform: rotate(-360deg); } }
.spool-hole {
  inset: 11px; display: flex; align-items: center; justify-content: center;
  background: rgba(20, 20, 20, 0.88); box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.5);
}
.tile--empty .spool-hole { background: transparent; box-shadow: none; }
.spool-core { display: block; width: 7px; height: 7px; border-radius: 50%; background: var(--slot-color); box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.3); }
.spool-pct { color: #fff; font-size: 0.55rem; font-weight: 800; line-height: 1; }
.tile-text { flex: 1 1 auto; min-width: 0; line-height: 1.25; }
.tile-material, .tile-meta, .tile-remaining, .tile-details { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.tile-remaining { font-size: 0.7rem; font-weight: 600; }
.tile-material { font-size: 0.88rem; font-weight: 700; }
.tile-meta { font-size: 0.72rem; opacity: 0.75; }
.tile-details { font-size: 0.68rem; opacity: 0.7; }
.tile-status--feeding, .tile-status--warning { color: var(--c-warning); font-weight: 600; }

/* Dryer, as AceDryer. */
.dryer { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; margin-top: 10px; padding-top: 8px; border-top: 1px solid var(--c-line); }
.dryer-label { display: inline-flex; align-items: center; gap: 6px; font-weight: 500; }
.dryer-label--on .icon { fill: var(--c-warning); }
.dryer-label--error .icon { fill: var(--c-error); }
.presets { display: inline-flex; flex-wrap: wrap; gap: 4px; margin-left: auto; }
.preset {
  padding: 3px 8px; border: 1px solid var(--c-primary); border-radius: 6px; background: transparent;
  color: var(--c-primary); font: inherit; font-size: 0.75rem; font-weight: 600; cursor: pointer;
}
.preset--suggested { background: var(--c-primary); color: #fff; }
.text-btn {
  border: 0; background: transparent; color: var(--c-primary); font: inherit; font-weight: 600;
  font-size: 0.85rem; padding: 6px 12px; border-radius: 6px; cursor: pointer; text-transform: uppercase;
}
.text-btn:hover:not([disabled]) { background: rgba(128, 128, 128, 0.15); }
.dryer .text-btn { margin-left: auto; }
.text-btn--primary { background: var(--c-primary); color: #fff; }
.text-btn--error { background: var(--c-error); color: #fff; }

/* Print mapping and runout groups (AceRunoutGroups framed). */
.framed { margin-top: 12px; padding: 10px; border: 1px solid var(--c-line); border-radius: 12px; }
.framed-header { display: flex; align-items: center; gap: 6px; margin-bottom: 6px; font-size: 0.9rem; font-weight: 700; }
.framed-header .icon { width: 16px; height: 16px; }
.framed-note { margin-left: auto; overflow: hidden; font-size: 0.72rem; font-weight: 400; opacity: 0.65; text-overflow: ellipsis; white-space: nowrap; }
.map-row { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 6px; padding: 4px 0; font-size: 0.82rem; }
.map-row + .map-row { border-top: 1px solid var(--c-line); }
.map-row--blocked { color: var(--c-error); }
.map-reason { width: 100%; font-size: 0.75rem; opacity: 0.8; }
.warn .icon { width: 16px; height: 16px; fill: var(--c-warning); }
.group { padding: 6px 8px; border-radius: 8px; }
.group + .group { margin-top: 6px; }
.group--active { background: color-mix(in srgb, var(--c-primary) 10%, transparent); }
.group-head { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; font-size: 0.82rem; font-weight: 600; }
.group-note { font-size: 0.72rem; font-weight: 400; opacity: 0.65; }
.chain { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; margin-top: 4px; }
.chain-step { display: inline-flex; align-items: center; gap: 4px; padding: 1px 8px; border: 1px solid var(--c-line); border-radius: 10px; font-size: 0.78rem; }
.chain-step--loaded { border-color: var(--c-primary); }
.dot { display: inline-block; width: 10px; height: 10px; border-radius: 50%; box-shadow: 0 0 0 1px rgba(128, 128, 128, 0.8); }
.inuse { padding: 0 5px; border-radius: 8px; background: var(--c-primary); color: #fff; font-size: 0.64rem; font-weight: 600; }
.caption { font-size: 0.78rem; opacity: 0.7; }
.toast {
  margin-top: 10px; padding: 8px 12px; border-radius: 8px; font-size: 0.82rem;
  background: color-mix(in srgb, var(--c-success) 18%, transparent);
}
.dlg {
  width: min(560px, calc(100vw - 16px)); max-height: min(88vh, 760px); padding: 0; border: 1px solid var(--c-line);
  border-radius: 14px; background: var(--card-background-color, #1c1c1c); color: var(--primary-text-color);
  box-shadow: 0 12px 40px rgba(0, 0, 0, 0.5); overflow: hidden; font-family: inherit;
}
.dlg[open] { display: flex; flex-direction: column; }
.dlg::backdrop { background: rgba(0, 0, 0, 0.55); }
.dlg-head { display: flex; align-items: center; gap: 10px; padding: 12px 8px 10px 16px; border-bottom: 1px solid var(--c-line); }
.dlg-icon { width: 22px; height: 22px; }
.dlg-heading { flex: 1 1 auto; min-width: 0; font-size: 1.05rem; font-weight: 500; line-height: 1.2; }
.dlg-sub { font-size: 0.78rem; opacity: 0.7; font-weight: 400; }
.dlg-body { flex: 1 1 auto; overflow: auto; padding: 12px 16px 6px; }
.dlg-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 10px 12px; border-top: 1px solid var(--c-line); }
.dlg-actions .spacer { flex: 1 1 auto; }
.dlg-tabs { display: flex; gap: 4px; margin-bottom: 12px; border-bottom: 1px solid var(--c-line); }
.dlg-tab {
  border: 0; border-bottom: 2px solid transparent; background: transparent; color: inherit; font: inherit;
  font-size: 0.88rem; font-weight: 600; padding: 8px 14px; cursor: pointer; opacity: 0.7;
}
.dlg-tab--on { border-bottom-color: var(--c-primary); color: var(--c-primary); opacity: 1; }
.dlg-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.field { display: flex; flex-direction: column; gap: 4px; min-width: 0; font-size: 0.75rem; }
.field > span:first-child { opacity: 0.75; font-weight: 600; }
.field--wide { grid-column: 1 / -1; }
.field input, .field select {
  box-sizing: border-box; width: 100%; min-width: 0; height: 36px; padding: 0 10px; border: 1px solid rgba(128, 128, 128, 0.45);
  border-radius: 8px; background: rgba(128, 128, 128, 0.1); color: inherit; font: inherit; font-size: 0.9rem;
}
.field select option { background: var(--card-background-color, #1c1c1c); color: var(--primary-text-color); }
.field input:focus, .field select:focus { outline: 2px solid var(--c-primary); outline-offset: -1px; }
.field--search { position: relative; margin-top: 10px; }
.field--search .icon { position: absolute; left: 10px; top: 9px; opacity: 0.6; }
.field--search input { padding-left: 34px; }
.color-row { display: flex; gap: 6px; }
.color-row input[type="color"] { flex: 0 0 44px; width: 44px; padding: 2px; cursor: pointer; }
.color-row input[type="text"] { font-family: var(--code-font-family, monospace); text-transform: uppercase; }
.dlg-color { margin-top: 10px; }
.dlg-hint { margin: 6px 0 0; font-size: 0.74rem; opacity: 0.7; display: flex; gap: 6px; align-items: flex-start; }
.dlg-hint .icon { width: 15px; height: 15px; }
.plist {
  max-height: 240px; overflow: auto; margin-top: 4px; border: 1px solid var(--c-line); border-radius: 10px;
  background: rgba(128, 128, 128, 0.05);
}
.plist-empty { padding: 14px; font-size: 0.82rem; opacity: 0.7; }
.prow {
  display: flex; align-items: center; gap: 10px; width: 100%; padding: 7px 10px; border: 0; border-bottom: 1px solid rgba(128, 128, 128, 0.15);
  background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer;
}
.prow:last-child { border-bottom: 0; }
.prow:hover { background: rgba(128, 128, 128, 0.12); }
.prow--on { background: color-mix(in srgb, var(--c-primary) 18%, transparent); box-shadow: inset 3px 0 0 var(--c-primary); }
.prow-text { display: flex; flex-direction: column; min-width: 0; }
.prow-name, .prow-detail { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.prow-name { font-size: 0.88rem; font-weight: 600; }
.prow-detail { font-size: 0.72rem; opacity: 0.7; }
.dlg-label { margin: 14px 0 6px; font-size: 0.72rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; opacity: 0.75; }
.dlg-current { display: flex; align-items: center; gap: 8px; padding: 8px 10px; border: 1px dashed rgba(128, 128, 128, 0.45); border-radius: 8px; font-size: 0.85rem; }
.pdot {
  display: inline-block; flex: 0 0 auto; width: 12px; height: 12px; border-radius: 50%; background: var(--slot-color);
  box-shadow: 0 0 0 1px rgba(128, 128, 128, 0.6), 0 0 0 3px var(--slot-outline, transparent);
}
.text-btn { display: inline-flex; align-items: center; gap: 6px; }
.text-btn .icon { width: 16px; height: 16px; }
.text-btn[disabled] { opacity: 0.4; cursor: default; }
.text-btn--danger { color: var(--c-error); }
.alert--warning { background: color-mix(in srgb, var(--c-warning) 15%, transparent); color: var(--c-warning); }
@media (max-width: 480px) {
  .dlg-grid { grid-template-columns: minmax(0, 1fr); }
  .dlg { max-height: calc(100vh - 16px); }
}
.toast--error { background: color-mix(in srgb, var(--c-error) 18%, transparent); }
.overlay {
  position: absolute; inset: 0; z-index: 10; display: flex; align-items: center; justify-content: center; padding: 16px;
  background: rgba(0, 0, 0, 0.55);
}
.dialog {
  max-width: 420px; padding: 18px 18px 10px; border-radius: 12px; background: var(--card-background-color, #1c1c1c);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.5); border: 1px solid var(--c-line);
}
.dialog-text { font-size: 0.95rem; line-height: 1.45; }
.dialog-cmd { display: block; margin-top: 10px; padding: 6px 8px; border-radius: 6px; background: rgba(128, 128, 128, 0.15); font-size: 0.8rem; }
.dialog-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 12px; }
@media (prefers-reduced-motion: reduce) {
  .busy, .pulse, .spinner, .spin { animation: none !important; }
}
`;

if (!customElements.get("acepro-sv08-card")) {
  customElements.define("acepro-sv08-card", AceProSv08Card);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "acepro-sv08-card",
    name: "ACE Pro SV08",
    description: "ACE Pro slots, loaded tool, dryer, print mapping and runout groups (Mainsail ACE panel port).",
    preview: false,
  });
  console.info(`%c ACEPRO-SV08-CARD %c v${CARD_VERSION} `, "background:#03a9f4;color:#fff", "");
}
