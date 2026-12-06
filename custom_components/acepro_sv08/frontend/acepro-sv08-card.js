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

const CARD_VERSION = "0.2.0";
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
};

const STRINGS = {
  en: {
    unavailable: "ACE status unavailable: {reason}",
    not_loaded: "the ACE Pro SV08 integration is not set up (or entry_id in the card is wrong)",
    not_connected: "Moonraker is not connected or Klippy is not ready",
    loading_status: "waiting for the first update",
    unload: "Unload", unload_tool: "Unload T{tool}", settings: "ACE settings",
    while_printing: "Not available while printing",
    disabled: "ACE Pro support is off: tool changes and slot moves are ignored.",
    no_data: "no data", idle: "idle", support_off: "support off", toolchange: "tool change", printing: "printing",
    tool_loaded: "T{tool} loaded", no_tool: "No tool loaded",
    sensor_on: "filament", sensor_off: "empty", toolhead: "Toolhead", splitter: "Splitter",
    runout_swap: "Runout swap", mapping: "Tool map", mapping_hint: "Tool in the file → ACE slot that prints it",
    blocked: "Start blocked: {error}",
    changing: "Tool change → T{tool}", changing_unload: "Unloading",
    phase_heat: "Heating", phase_cut: "Cutting", phase_retract: "Retracting", phase_load: "Loading",
    phase_purge: "Purging", phase_wipe: "Wiping",
    temp_hint: "ACE chamber temperature",
    active: "Active", src_rfid: "RFID", src_library: "Library", src_manual: "Manual",
    empty: "Empty", not_set: "Not set", no_filament: "No filament", assign: "Assign a filament",
    load: "Load T{tool}", feeding: "feeding",
    left_of: "{left} of {total} m, ~{grams} g", klipper_estimate: "Klipper estimate",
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
    confirm_load: "Load T{tool} ({name})? The printer heats, unloads the current tool and purges the new filament.",
    confirm_unload: "Unload T{tool} back into the ACE?",
    confirm_dry_stop: "Stop drying? It turns off the ACE heater and fans.",
    cancel: "Cancel", confirm: "Confirm", sent: "Sent: {cmd}", failed: "Failed: {err}",
  },
  it: {
    unavailable: "Stato ACE non disponibile: {reason}",
    not_loaded: "l'integrazione ACE Pro SV08 non è configurata (o entry_id nella card è sbagliato)",
    not_connected: "Moonraker non è connesso o Klippy non è pronto",
    loading_status: "in attesa del primo aggiornamento",
    unload: "Scarica", unload_tool: "Scarica T{tool}", settings: "Impostazioni ACE",
    while_printing: "Non disponibile durante la stampa",
    disabled: "Supporto ACE Pro disattivato. Cambi tool e movimenti degli slot vengono ignorati.",
    no_data: "nessun dato", idle: "inattivo", support_off: "supporto disattivato", toolchange: "cambio tool", printing: "in stampa",
    tool_loaded: "T{tool} caricato", no_tool: "Nessun tool caricato",
    sensor_on: "filamento", sensor_off: "vuoto", toolhead: "Toolhead", splitter: "Splitter",
    runout_swap: "Runout swap", mapping: "Mappatura", mapping_hint: "Tool nel file → slot ACE che lo stampa",
    blocked: "Avvio bloccato: {error}",
    changing: "Cambio tool → T{tool}", changing_unload: "Scaricamento",
    phase_heat: "Riscaldamento", phase_cut: "Taglio", phase_retract: "Ritrazione", phase_load: "Caricamento",
    phase_purge: "Spurgo", phase_wipe: "Pulizia",
    temp_hint: "Temperatura della camera ACE",
    active: "Attivo", src_rfid: "RFID", src_library: "Libreria", src_manual: "Manuale",
    empty: "Vuoto", not_set: "Non impostato", no_filament: "Nessun filamento", assign: "Assegna un filamento",
    load: "Carica T{tool}", feeding: "in alimentazione",
    left_of: "{left} di {total} m, ~{grams} g", klipper_estimate: "stima Klipper",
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
    confirm_load: "Caricare T{tool} ({name})? La stampante scalda, scarica il tool attuale e spurga il nuovo filamento.",
    confirm_unload: "Scaricare T{tool} riportandolo nell'ACE?",
    confirm_dry_stop: "Fermare l'essiccazione? Spegne il riscaldatore e le ventole dell'ACE.",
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
        const name = slot?.name || this._slotMaterial(slot) || `T${tool}`;
        this._ask(this._t("confirm_load", { tool, name }), "load_slot", { slot: tool + 1 }, `ACE_CHANGE_TOOL TOOL=${tool}`, `load_${tool}`);
        break;
      }
      case "unload":
        this._ask(this._t("confirm_unload", { tool: this._currentTool }), "unload", {}, "ACE_CHANGE_TOOL TOOL=-1", "unload");
        break;
      case "dry":
        this._call("dry_start", { material: target.dataset.material }, `ACE_DRY MATERIAL=${target.dataset.material}`, "dry");
        break;
      case "dry-stop":
        this._ask(this._t("confirm_dry_stop"), "dry_stop", {}, "ACE_DRY_STOP", "dry");
        break;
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
    this.shadowRoot.innerHTML = `<style>${STYLE}</style>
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
    const unloadTitle = this._printing ? this._t("while_printing") : (tool >= 0 ? this._t("unload_tool", { tool }) : this._t("unload"));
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
    return `<span class="head-actions">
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
      ${this._renderProgress(ace)}
      ${this._renderUnit()}
      ${this._renderExternal(ace)}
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
      `<span class="chip ${tool >= 0 ? "chip--primary" : ""}">${icon("Printer3dNozzle")}${esc(tool >= 0 ? this._t("tool_loaded", { tool }) : this._t("no_tool"))}</span>`,
    ];
    for (const [key, label] of [["toolhead_sensor", "toolhead"], ["rdm_sensor", "splitter"]]) {
      const value = ace[key];
      if (typeof value !== "boolean") continue;
      chips.push(`<span class="chip ${value ? "chip--success" : ""}">${esc(this._t(label))}: ${esc(this._t(value ? "sensor_on" : "sensor_off"))}</span>`);
    }
    if (ace.endless_spool_enabled) {
      chips.push(`<span class="chip chip--success">${icon("AllInclusive")}${esc(this._t("runout_swap"))}: ${esc(this._state(ace.endless_spool_match_mode || "exact"))}</span>`);
    }
    const map = Object.entries(ace.tool_map || {}).map(([from, to]) => `T${from} → T${to}`).join(", ");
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
    const label = typeof target === "number" && target >= 0 ? this._t("changing", { tool: target }) : this._t("changing_unload");
    const phase = ace.toolchange_phase ? this._t(`phase_${ace.toolchange_phase}`) : "";
    return `<div class="operation"><span class="spinner"></span>${esc(label)}${phase ? ` · ${esc(phase)}` : ""}</div>`;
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
        <div class="slot-grid">${this._slots.map((slot) => this._renderTile(slot)).join("")}</div>
        ${this._renderDryer()}
      </section>`;
  }

  /** The external spool (ace.external_spool, the tool after the last ACE slot) as AceUnitGrid's unit -1. */
  _renderExternal(ace) {
    const ext = ace.external_spool;
    if (!ext || typeof ext.tool !== "number") return "";
    const off = this._live.enabled === false;
    return `<section class="unit">
        <header class="unit-header">
          <span class="unit-title">${esc(this._t("external"))}</span>
          <span class="chip chip--xs ${off ? "chip--primary" : ""}">${esc(this._t(off ? "ext_in_use" : "ext_spare"))}</span>
        </header>
        <div class="slot-grid">${this._renderTile({ ...ext, status: ext.status || "empty" }, true)}</div>
      </section>`;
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
    const status = feeding ? this._t("feeding") : (this._state(slot.status) || this._t("st_unknown"));
    const statusClass = feeding ? "tile-status--feeding" : (empty || slot.status === "ready" ? "" : "tile-status--warning");
    const action = external ? "" : active
      ? this._btn({ action: "unload", iconName: "Eject", title: this._t("unload_tool", { tool }), disabled: !this._canMove, busy: !!this._busy.unload, cls: "icon-btn--sm icon-btn--warning" })
      : this._btn({ action: "load", iconName: "Play", title: this._printing ? this._t("while_printing") : this._t("load", { tool }), disabled: !this._canMove || empty, busy: !!this._busy[`load_${tool}`], extra: `data-tool="${tool}"`, cls: "icon-btn--sm icon-btn--primary" });
    return `<article class="tile ${active ? "tile--loaded" : ""} ${empty ? "tile--empty" : ""} ${feeding ? "tile--feeding" : ""}"
        style="--slot-color:${color};--slot-outline:${colorOutline(color)}" aria-label="T${tool}: ${esc(primary)}">
        <div class="tile-head">
          <span class="tile-badge" title="${external ? esc(this._t("external")) : `Slot ${tool + 1}`}, tool T${tool}">${external ? "E" : tool + 1}</span>
          ${active ? `<span class="tile-active">${esc(this._t("active"))}</span>` : ""}
          ${empty ? "" : `<span class="tile-source">${esc(this._t(source))}</span>`}
        </div>
        <div class="spool" title="${esc([`T${tool}`, this._slotMaterial(slot), slot.brand, leftText].filter(Boolean).join(" · "))}">
          <div class="spool-ring"></div>
          <div class="spool-hole">${empty ? "" : left ? `<span class="spool-pct">${Math.round(left.percent)}%</span>` : '<span class="spool-core"></span>'}</div>
        </div>
        <div class="tile-text">
          <div class="tile-material" title="${esc(primary)}">${esc(primary)}</div>
          <div class="tile-meta" title="${esc(secondary)}">${esc(secondary)}</div>
          <div class="tile-status ${statusClass}">${esc(status.charAt(0).toUpperCase() + status.slice(1))}</div>
        </div>
        <div class="tile-actions">${action}</div>
      </article>`;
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
            <span class="step"><span class="dot" style="background:${safeColor(row.color)}"></span>T${esc(row.tool)} · ${esc(row.material || "?")}</span>
            ${icon("ArrowRightThin")}
            <span class="step"><span class="dot" style="background:${safeColor(row.slot_color)}"></span>${slot === null ? "?" : `Slot ${slot + 1} (T${slot})`}${row.slot_material ? ` · ${esc(row.slot_material)}` : ""}</span>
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
    return `<span class="step ${loaded ? "step--loaded" : ""}" title="${esc(slot ? this._slotMaterial(slot) : "")}">
        <span class="dot" style="background:${slot ? slotColor(slot) : "#888888"}"></span>T${esc(tool)}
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

/* The ACE unit: K2-OpenHost .cfs-unit, as AceUnitGrid. */
.unit { container-type: inline-size; min-width: 0; margin-top: 12px; padding: 10px; border: 1px solid var(--c-line); border-radius: 12px; }
.unit--offline { border-style: dashed; }
.unit--offline .slot-grid { opacity: 0.55; }
.unit-header { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 8px; min-height: 24px; }
.unit-title { font-size: 0.9rem; font-weight: 700; letter-spacing: 0.02em; }
.unit-env { display: inline-flex; align-items: center; gap: 2px; margin-left: auto; font-size: 0.78rem; opacity: 0.85; white-space: nowrap; }
.unit-env .icon { width: 14px; height: 14px; }
.unit-device { overflow: hidden; font-size: 0.72rem; opacity: 0.6; text-overflow: ellipsis; white-space: nowrap; }
.slot-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-top: 8px; }
@container (min-width: 500px) { .slot-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }

/* Slot tiles: K2-OpenHost .cfs-tile, as AceSlotCard. */
.tile {
  position: relative; display: flex; flex-direction: column; align-items: center; min-width: 0; height: 100%;
  padding: 12px 8px 6px; overflow: hidden; text-align: center; box-sizing: border-box;
  border: 1px solid var(--c-line); border-radius: 10px; background: rgba(128, 128, 128, 0.06);
}
.tile::before {
  content: ""; position: absolute; inset: 0 0 auto 0; height: 4px; background: var(--slot-color);
  box-shadow: inset 0 -1px 0 var(--slot-outline, transparent);
}
.tile--empty { border-style: dashed; background: transparent; }
.tile--empty::before { background: transparent; }
.tile--empty .tile-text { opacity: 0.6; }
.tile--loaded { border-color: var(--c-primary); box-shadow: inset 0 0 0 1px var(--c-primary); }
.tile-head { display: flex; align-items: center; gap: 4px; width: 100%; min-height: 20px; }
.tile-badge {
  display: inline-flex; align-items: center; justify-content: center; min-width: 20px; height: 20px; padding: 0 5px;
  box-sizing: border-box; border-radius: 10px; background: rgba(128, 128, 128, 0.22); font-size: 0.72rem; font-weight: 700;
}
.tile-active, .tile-source {
  overflow: hidden; padding: 1px 6px; border-radius: 9px; font-size: 0.66rem; font-weight: 600;
  line-height: 16px; text-overflow: ellipsis; white-space: nowrap;
}
.tile-active { background: var(--c-primary); color: #fff; }
.tile-source { margin-left: auto; border: 1px solid rgba(128, 128, 128, 0.45); opacity: 0.85; }
.spool { position: relative; flex: 0 0 auto; width: 64px; height: 64px; margin: 8px 0 6px; }
.spool-ring, .spool-hole { position: absolute; border-radius: 50%; }
.spool-ring { inset: 0; border: 2px dashed rgba(128, 128, 128, 0.5); box-sizing: border-box; }
.tile:not(.tile--empty) .spool-ring {
  border: 0; background-color: var(--slot-color);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.35), inset 0 0 0 1px rgba(255, 255, 255, 0.18), 0 0 0 2px var(--slot-outline, transparent);
}
/* Feed assist on this slot: a light sector turns on the spool (kept with reduced motion, as Mainsail). */
.tile--feeding .spool-ring {
  background-image: conic-gradient(transparent 0deg 320deg, rgba(255, 255, 255, 0.35) 320deg 360deg);
  animation: spool-spin 3s linear infinite;
}
@keyframes spool-spin { to { transform: rotate(-360deg); } }
.spool-hole {
  inset: 18px; display: flex; align-items: center; justify-content: center;
  background: rgba(20, 20, 20, 0.88); box-shadow: inset 0 2px 4px rgba(0, 0, 0, 0.5);
}
.tile--empty .spool-hole { background: transparent; box-shadow: none; }
.spool-pct { color: #fff; font-size: 0.6rem; font-weight: 700; line-height: 1; }
.spool-core { width: 10px; height: 10px; border-radius: 50%; background: var(--slot-color); box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.3); }
.tile-text { width: 100%; min-width: 0; }
.tile-material { overflow: hidden; font-size: 0.98rem; font-weight: 700; line-height: 1.25; text-overflow: ellipsis; white-space: nowrap; }
.tile-meta {
  display: -webkit-box; overflow: hidden; font-size: 0.76rem; line-height: 1.3; opacity: 0.75;
  overflow-wrap: anywhere; -webkit-box-orient: vertical; -webkit-line-clamp: 2;
}
.tile-status { overflow: hidden; font-size: 0.7rem; opacity: 0.75; text-overflow: ellipsis; white-space: nowrap; }
.tile-status--feeding { color: var(--c-warning); opacity: 1; }
.tile-status--warning { color: var(--c-warning); }
.tile-actions { display: flex; justify-content: center; gap: 2px; width: 100%; margin-top: auto; padding-top: 6px; }
@container (max-width: 499px) {
  .tile {
    display: grid; grid-template-columns: 46px minmax(0, 1fr);
    grid-template-areas: "head head" "spool text" "actions actions";
    column-gap: 10px; align-items: center; padding: 10px 8px 2px; text-align: left;
  }
  .tile-head { grid-area: head; margin-bottom: 6px; }
  .spool { grid-area: spool; width: 46px; height: 46px; margin: 0; }
  .spool-hole { inset: 12px; }
  .spool-pct { font-size: 0.5rem; }
  .tile-text { grid-area: text; align-self: start; }
  .tile-material { font-size: 0.92rem; }
  .tile-actions { grid-area: actions; justify-content: flex-start; margin-left: -6px; padding-top: 2px; }
}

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
.step { display: inline-flex; align-items: center; gap: 4px; padding: 1px 8px; border: 1px solid var(--c-line); border-radius: 10px; font-size: 0.78rem; }
.step--loaded { border-color: var(--c-primary); }
.dot { display: inline-block; width: 10px; height: 10px; border-radius: 50%; box-shadow: 0 0 0 1px rgba(128, 128, 128, 0.8); }
.inuse { padding: 0 5px; border-radius: 8px; background: var(--c-primary); color: #fff; font-size: 0.64rem; font-weight: 600; }
.caption { font-size: 0.78rem; opacity: 0.7; }
.toast {
  margin-top: 10px; padding: 8px 12px; border-radius: 8px; font-size: 0.82rem;
  background: color-mix(in srgb, var(--c-success) 18%, transparent);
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
