# ACE Pro SV08 per Home Assistant

[English](README.md)

Integrazione di Home Assistant per l'Anycubic **ACE Pro** (firmware OpenACE) di una
**Sovol SV08** con Klipper e il driver [acepro-any-klipper](https://github.com/MzTechnology97/acepro-any-klipper)
(branch `sv08`). Si collega a Moonraker via websocket, riceve ogni modifica di
`printer.objects.ace` e `ace_instance_0` nel momento in cui avviene e include una card
Lovelace: il porting del pannello ACE di Mainsail (mainsail-acepro), servito
dall'integrazione e aggiunto da solo alle dashboard.

È la gemella di [ha-k2-openhost](https://github.com/MzTechnology97/ha-k2-openhost)
(il CFS della K2): stessa struttura, stesso websocket, stessi blocchi di Mainsail.

## Requisiti

- Driver ACE caricato in Klipper (`printer.objects.ace` deve avere `ace_instances`).
  `ace.print_info`, `ace.print_mapping` e l'interruttore `slot_pa` arrivano con il
  commit driver `8551655`: con un driver più vecchio le entità della mappatura di
  stampa e quell'interruttore restano *non disponibili*, il resto funziona.
- Le macro `ACE_DRY` / `ACE_DRY_STOP` di `sv08_ace.cfg` per l'essiccatore.
- Moonraker raggiungibile da Home Assistant (porta 7125 di default). L'indirizzo di
  Home Assistant deve essere in `[authorization] trusted_clients` di Moonraker,
  oppure inserisci una chiave API di Moonraker nella configurazione.
- Home Assistant 2025.1 o successivo (test eseguiti con la 2026.10).

## Installazione

### HACS (repository personalizzato)

1. In HACS apri il menu (⋮, in alto a destra) → **Repository personalizzati**.
2. Repository: `https://github.com/MzTechnology97/ha-acepro-sv08`, tipo **Integrazione** → **Aggiungi**.
3. Cerca **ACE Pro SV08** in HACS → **Scarica**.
4. Riavvia Home Assistant.
5. **Impostazioni → Dispositivi e servizi → Aggiungi integrazione → ACE Pro SV08**,
   poi inserisci host e porta di Moonraker della SV08. La configurazione controlla che
   Moonraker risponda e che Klipper abbia l'oggetto `ace`.

### Manuale

Copia `custom_components/acepro_sv08` in `/config/custom_components/`, riavvia Home
Assistant e aggiungi l'integrazione come al punto 5.

## Entità

Un dispositivo **ACE Pro**. Gli slot sono numerati 1-4 come sul pannello: lo slot *n*
è il tool T*(n-1)* (slot 4 = T3).

| Entità | Contenuto |
| --- | --- |
| `sensor.ace_pro_slot_<n>_status` | Stato dello slot (`ready`, `empty`, `feeding`, ...) |
| `sensor.ace_pro_slot_<n>_material` | Materiale; attributi `name`, `color_hex`, `filament_id`, `source`, `rfid`, `target_temp`, `loaded`, `feeding` |
| `sensor.ace_pro_slot_<n>_color` | Colore `#rrggbb` |
| `sensor.ace_pro_slot_<n>_name` | Nome del profilo filamento |
| `sensor.ace_pro_slot_<n>_remaining` | Filamento rimasto nella bobina in % (driver `ac62d83`+, stima di Klipper); attributi `remaining_m`, `total_m`, `remaining_g`, `length_source`, `calibrated` |
| `sensor.ace_pro_external_spool_status`, `..._material`, `..._color`, `..._name` | La bobina esterna (driver `b3bae88`+), che alimenta direttamente la testina con l'ACE spento; attributo `in_use` sul materiale |
| `sensor.ace_pro_loaded_tool` | `T3` oppure `none`, con slot, materiale, colore e tool di destinazione |
| `binary_sensor.ace_pro_tool_change` | Cambio tool in corso, con la fase (`heat`, `cut`, ...) |
| `sensor.ace_pro_dryer` | Stato dell'essiccatore (`drying`, `stop`) con temperatura obiettivo e durata |
| `sensor.ace_pro_dryer_remaining` | Minuti rimanenti di essiccazione |
| `sensor.ace_pro_dryer_temperature`, `..._heater_1_temperature`, `..._heater_2_temperature`, `..._box_1_temperature`, `..._box_2_temperature`, `..._mcu_temperature` | I `temperature_sensor ACE_*` |
| `sensor.ace_pro_tool_map` | `T0→T3`: tool nel file → tool che lo stampa |
| `sensor.ace_pro_print_mapping` | `ok` / `blocked` (driver 8551655+), con lo slot di ogni tool (1-4), `source`, `reason`, `color_differs` |
| `binary_sensor.ace_pro_print_start_blocked` | Acceso se l'ultimo avvio è stato rifiutato; attributo `reason` |
| `binary_sensor.ace_pro_toolhead_filament`, `..._splitter_filament` | Sensori filamento |
| `sensor.ace_pro_connection` | Collegamento seriale Klipper ↔ ACE (`connected`, ...) con firmware (diagnostica) |
| `binary_sensor.ace_pro_connected` | Moonraker connesso e Klippy pronto (diagnostica) |
| `switch.ace_pro_spool_handoff`, `..._pause_on_filament_stall`, `..._prefer_loaded_identical_spool`, `..._unload_after_print`, `..._ace_idle_while_unloading`, `..._spool_pressure_advance` | Le logiche driver di `ACE_SET_LOGIC` |

## Azioni

| Azione | G-code | Blocchi |
| --- | --- | --- |
| `acepro_sv08.load_slot` (`slot`: 1-4) | `ACE_CHANGE_TOOL TOOL=n-1` | Rifiutata in stampa o in pausa, durante un cambio tool, con ACE disattivato o scollegato, per slot vuoto o già caricato |
| `acepro_sv08.unload` | `ACE_CHANGE_TOOL TOOL=-1` | Come sopra, e senza tool caricato |
| `acepro_sv08.dry_start` (`material`: PLA, PETG, ABS, ASA, TPU, PA) | `ACE_DRY MATERIAL=...` | ACE collegato |
| `acepro_sv08.dry_stop` | `ACE_DRY_STOP` | ACE collegato |
| `acepro_sv08.set_logic` (`name`, `enabled`) | `ACE_SET_LOGIC NAME= ENABLE=` | La logica deve esistere nel driver installato |
| `acepro_sv08.rfid_scan` (`slot`: 1-4, vuoto = tutti) | `ACE_SCAN_RFID INSTANCE=0 SLOT=` / `ALL=1` | Scan job di OpenACE (`fa_rfid_scan_jobs`); rifiutata in stampa, durante un cambio tool e su uno slot vuoto |
| `acepro_sv08.assign_slot` (`slot`: 1-5, `filament_id`, `color`) | `ACE_SLOT_ASSIGN T= ID= COLOR=` | Un profilo della libreria con il colore di questa bobina; lo slot 5 è la bobina esterna |
| `acepro_sv08.set_slot` (`slot`: 1-5, `material`, `color`, `temp`, `preset`) | `ACE_SET_SLOT T= MATERIAL= COLOR= TEMP=` | Un profilo manuale |
| `acepro_sv08.clear_slot` (`slot`: 1-5) | `ACE_SET_SLOT T= EMPTY=1` | Non sullo slot caricato |

In stampa le azioni di modifica rifiutano lo slot caricato (e la bobina esterna con l'ACE spento), come fa K2-OpenHost.

Carico e scarico durano minuti: l'azione torna appena Moonraker ha il comando
(`wait: true` per attendere la fine) e un errore arriva come evento
`acepro_sv08_command_failed`.

## Card

L'integrazione serve `/acepro_sv08/acepro-sv08-card.js` e la aggiunge da sola alle
risorse delle dashboard. Aggiungila dal selettore (**ACE Pro SV08**) oppure in YAML:

```yaml
type: custom:acepro-sv08-card
# tutto facoltativo:
entry_id: 01J...   # solo con più di una stampante
title: ACE Pro
confirm: true      # chiede conferma prima di carico, scarico e stop essiccatore
```

Dall'alto: riga di stato (connessione · attività, tool caricato, sensori Toolhead e
Splitter, runout swap, mappatura, *Avvio bloccato* con il motivo), avanzamento del
cambio tool, l'unità ACE con le tile degli slot numerate 1-4 (la bobina gira mentre
l'ACE la alimenta, il filamento rimasto è al centro della bobina, pulsanti
carica/scarica), la bobina esterna, l'essiccatore (preset, quello consigliato
per le bobine caricate è pieno; *Ferma* durante l'essiccazione), la mappatura di
stampa e i gruppi runout. L'ingranaggio apre le logiche driver. Sopra le tile, il percorso del filamento come su K2-OpenHost mostra slot
dell'ACE, sensore dello splitter, sensore della testina e testina (tool caricato, temperatura dell'hotend), animato durante
un cambio tool. Il pulsante RFID in alto legge tutti i tag; ogni tile ha una matita che apre
il filamento dello slot (profilo dalla libreria con filtri marca/materiale e ricerca, oppure profilo manuale; segna
vuoto; rileggi RFID) e un pulsante che rilegge il suo tag. La libreria si legge a richiesta (`acepro_sv08/library`). Le etichette sono in
italiano o inglese secondo la lingua di Home Assistant.

## Test

Home Assistant non gira su Windows; esegui i test su Linux o WSL:

```bash
python3 -m venv .venv && .venv/bin/pip install pytest-homeassistant-custom-component
.venv/bin/python -m pytest
```

`tests/fixtures/moonraker_status.json` è una lettura vera della SV08 durante una
stampa (solo il nome del file G-code è sostituito).

## Licenza

GPL-3.0-or-later (vedi [LICENSE](LICENSE)). La card deriva dal pannello ACE di
mainsail-acepro (GPL-3.0). Usa i percorsi delle Material Design Icons di
Pictogrammers (Apache-2.0).
