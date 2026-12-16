# AVRoomie — Catalog & Schematic Update Tasks

> **Created:** 2026-12-16 · **Rev B:** 2026-12-16 (added Section D — schematic / drawing-set fixes)
> **Author:** Jonathan + Clint (AV review of the live site)
> **Reviewed pages:**
> - Planner: `https://avroomie.github.io/avroomie/?seats=8&displays=1&mode=BYOD`
> - Drawing set: `https://avroomie.github.io/avroomie/?seats=8&displays=1&mode=BYOD&bar=logitech-rally-bar-mini&view=schematic`
> **Current catalog:** 8 bars — Logitech Rally Bar Huddle, Rally Bar Mini, Rally Bar + Tap IP · Yealink MeetingBar A40, A50 · HP Poly Studio X32, X52, X72
> **Current drawing set:** AV-101 single line · AV-201 elevation & riser · AV-301 cable schedule · AV-302 infrastructure & notes

| Section | Scope | Tasks |
|---|---|---|
| A | Data fixes to the existing catalog | A1–A6 |
| B | Wording, warnings, new catalog fields | B1–B7 |
| C | New products (Cisco Room Bar ready; Rally Bar 2 announced; Neat & Jabra research) | C1–C4 |
| D | Schematic / drawing-set fixes and polish | D1–D10 |

---

## How to use this file (for Claude Code)

1. Follow `CLAUDE.md` teaching mode: explain each task before changing code, leave at least one piece for Jonathan to write, give a checkpoint after each task.
2. **Never invent a spec.** Every value below comes with a source URL. If a value says `null` / "not published", keep it `null` and keep the UI flag honest.
3. Before using any value, open its source link and confirm it. Manufacturer pages change; record the date you verified it in the catalog's `verified:` field.
4. Work top to bottom: **Section A (data fixes) → B (wording & warnings) → C (new products) → D (schematic fixes)**. One commit per task, Conventional Commits format. D1 and D2 are correctness issues — if time is short, do them right after Section A.
5. Tick the boxes as you go and add a learning-log entry at the end of the session.

---

## Section A — Data fixes to the existing catalog

### A1. Poly extra-mic limits are published — fix them
- [x] Update the Poly entries with the HP-published HP Poly Studio A2 Table Microphone limits:

| Bar | Max A2 Table Mics |
|---|---|
| Studio X32 | 2 |
| Studio X52 | 4 |
| Studio X72 | 4 |

- [x] Change the X52 card text from **"Supports extra mics (maximum not published)"** to **"Expandable to 4 extra mics (HP Poly Studio A2)"**. Do the same pattern for X32 (2) and X72 (4).
- [x] Mic accessory name in the BOM: **HP Poly Studio A2 Table Microphone**.
- **Source:** HP Poly Studio E360 page, footnote 1 (lists A2 support per bar) — https://www.hp.com/us-en/poly/video-conferencing/cameras-and-accessories/studio-e360.html
- **Checkpoint:** 8-seat BYOD room → X52 card shows "Expandable to 4 extra mics", no "maximum not published".

### A2. Mic-pod generation — prevent wrong pairings
- [x] Add a `generation` field to every mic-pod / accessory entry (e.g. `Rally Mic Pod` = gen 1, `Rally Mic Pod 2` = gen 2).
- [x] Add a `compatible_accessories` list to each bar. The engine must only add pods that appear in the selected bar's list.
- [x] Why: Logitech lists **Rally Bar 2** as incompatible with first-generation Rally Bar / Rally Bar Mini accessories, and pairs it with **Rally Mic Pod 2**.
- **Sources:** Logitech Sync announcement — https://hub.sync.logitech.com/learn/post/introducing-logitech-s-next-gen-teams-rooms-solutions-built-on-the-Iqoum89KDQHvhtt · partner-event report with compatibility slide (third-party, confirm on Logitech's own compatibility page before shipping) — https://hwbusters.com/peripherals/logitech-rally-bar-2-limassol/
- [x] Add a unit test: "Rally Bar 2 + Rally Mic Pod (gen 1)" must be rejected.
- **Checkpoint:** test passes; existing Rally Bar Mini rooms still recommend `Rally Mic Pod` (gen 1).

### A3. Logitech mic pickup ranges — sanity check
- [x] The site currently shows **Rally Bar Mini: 23 ft** and **Rally Bar: 15 ft** bar-mic reach. The larger bar covering less than the smaller one is backwards from how Logitech positions them. Re-open both datasheets and confirm the exact published values and units.
  - Rally Bar — https://www.logitech.com/en-us/products/video-conferencing/room-solutions/rallybar.html
  - Rally Bar Mini — https://www.logitech.com/en-us/products/video-conferencing/room-solutions/rally-bar-mini.html
- [x] Add a catalog validation warning (not a failure) when a bigger-tier bar has a shorter mic range than a smaller-tier bar from the same brand, so this kind of data slip is caught automatically.
- **Checkpoint:** values match datasheets; `verified:` date updated.

### A4. Yealink A40 mic range — confirm
- [x] Site shows **A40: 13 ft**. Yealink pages give a 4.5 m pick-up range figure (≈14.8 ft) on one page; confirm against the official A40 datasheet and use that exact value.
  - A40 page — https://www.yealink.com/en/product-detail/microsoft-teams-rooms-meetingbar-a40
  - Android solutions overview — https://www.yealink.com/en/onepage/android-meeting-solutions-2025-old
- **Checkpoint:** A40 card value matches the datasheet; if it changes to ~15 ft, the 8-seat room may no longer need the extra mic — check the recommendation updates correctly.

### A5. Yealink CTP25 charging wattage — keep the honest flag
- [x] Keep **"Yealink CTP25 (USB-C) charges the laptop, but the wattage isn't published."** Yealink confirms the single USB-C cable from the CTP25 carries content, BYOD and laptop charging, but publishes no wattage.
- [x] Do **not** use the 65W figure from the separate **Yealink BYOD Box** — different product.
- **Source:** https://www.yealink.com/en/onepage/what-is-one%E2%80%91cable-solution

### A6. Poly table USB-C wording
- [x] Change **"No table USB-C with laptop charging stated; laptop connects at the bar"** to:
  **"No first-party table USB-C kit. Laptop connects to the bar's USB-C port (DisplayPort Alt Mode). A validated third-party table extender can add charging."**
- [x] Research task (do **not** add to catalog yet): Lightware validated its **Taurus UCX** with the Poly Studio X series for BYOD, laptop charging and networking, but the test used X30/X50/X70. Confirm whether it's validated for X32/X52/X72 before adding it as a Poly table option.
  - Lightware validation report — https://lightware.com/pub/media/lightware/filedownloader/file/Compatibility-Report/Poly_Studio_X_series_validation_for_connectivity_for_Taurus_applications_v1.1.pdf
  - HP Poly compatibility guide (section "Table extension for BYOD and IP microphones or BYOD only") — https://kaas.hpcloud.hp.com/pdf-public/pdf_12785808_en-US-1.pdf

---

## Section B — Wording, warnings and new catalog fields

### B1. Standardize the card icons (one meaning each)
- [x] Document and enforce in code:

| Icon | Meaning | Example |
|---|---|---|
| ✓ | Meets the requirement, sourced | "Bar mics reach 23 ft; farthest seat ≈ 15 ft" |
| ! | Gap or risk the user must act on | "Charging wattage not published" |
| i | Requirement or info, not a problem | "Laptop needs USB-C with DisplayPort Alt Mode" |

- [x] Every `!` must say **what to do**, not only what's missing (e.g. "…confirm with Yealink or your integrator").

### B2. NEW FIELD — Teams Rooms certification status + warning
- [x] Add to every bar:
```yaml
mtr_certification:
  android_certified: null        # true/false from Microsoft's list
  android_version: null          # e.g. 10, 11, 13
  cert_end_date: null            # YYYY-MM-DD from Microsoft's list
  source: https://learn.microsoft.com/en-us/microsoftteams/devices/certified-hardware-android
  verified: null
```
- [x] Engine rule: if `mode == MTR` and `cert_end_date` < today → show **"! Microsoft Teams Rooms certification for this device ended on {date}. Check Microsoft's certified-devices list before buying."** and lower its score.
- [x] Why: Microsoft extended the certification end date for Android 10 and 11 devices from September 3, 2025, to **September 3, 2026**, which has now passed.
- **Checkpoint:** add a fixture bar with an expired date → MTR mode shows the warning; BYOD mode does not.

### B3. Laptop requirement on every USB-C BYOD path
- [x] Every one-cable USB-C option (Logitech Extend, Yealink CTP25, Cisco Room Bar) shows: **"i Laptop needs a USB-C port with DisplayPort Alt Mode."** (Already shown for Logitech; apply everywhere.)

### B4. NEW FIELD — `displays.max_in_byod_only`
- [x] Some bars support fewer screens in BYOD-only mode than in MTR mode (e.g. Neat Bar 2 without Neat Pad = single screen). Engine must use the BYOD value when `mode == BYOD` and rule the bar out of 2-display BYOD rooms if needed.

### B5. NEW FIELD — product `status`
- [x] Values: `active` | `announced` | `discontinued`.
- [x] `announced` products are hidden by default (toggle "Show announced products") and show **"! Announced — not yet shipping. Availability: {date or 'unconfirmed'}"**.
- [x] Apply: Rally Bar 2 = `announced` until ship date is confirmed. Logitech's Rally System 2 Pro, RoomMate 2 Pro and Rally Speaker 2 are stated as **Summer 2027** — do not add yet.

### B6. NEW FIELD — `field_notices`
- [x] Optional list on each product: `{ id, title, date, url }`. Show as `i` on the card.
- [x] First entry: Cisco Room Bar — see C1.

### B7. SEO / link previews
- [x] The app renders client-side, so crawlers and link previews see an empty page titled "AVRoomie". Add to `index.html`:
  - `<meta name="description" content="Brand-neutral conference room planner: enter seats or room size, get the right video bar, a parts list and a wiring schematic.">`
  - Open Graph tags: `og:title`, `og:description`, `og:url`, `og:image` (a screenshot of the 3D room)
- **Checkpoint:** paste the URL into a link-preview checker or Slack DM to yourself → title + description appear.

---

## Section C — New products

### C1. Cisco Room Bar + Room Bar BYOD  ✅ ready to add

**Positioning for AVRoomie:** Huddle / small rooms on its own mics; **medium only with a Cisco external mic**. Two SKUs matter: **Room Bar** (with Room Navigator touch controller → MTR or Webex) and **Room Bar BYOD** (laptop-only, can be upgraded later).

#### Wiring (BYOD and MTR)
```
 DISPLAY WALL                                   TABLE
┌──────────────┐ HDMI out 1 ─────▶ Display 1
│              │ HDMI out 2 ─────▶ Display 2 (optional)
│  CISCO       │ LAN (RJ-45) ────▶ Network drop
│  ROOM BAR    │ PoE (RJ-45) ─────────────────────────▶ Room Navigator (table/wall)   [MTR/Webex SKU]
│              │ PoE audio port ──────────────────────▶ Cisco IP mic (e.g. Table Mic Pro) [medium rooms]
│              │ USB-C in ◀───────────────────────────── Laptop (single USB-C, DP Alt Mode)  [BYOD]
│              │ 12V DC ◀── PSU-12VDC-86W ◀── outlet
└──────────────┘
```

#### Specs (all from Cisco's Room Bar data sheet unless noted)

| Field | Value | Notes |
|---|---|---|
| Room fit (built-in mics) | Up to **5 seated people within 3 m** (~10 ft) | Cisco recommends an external mic for mid-sized rooms with more than 5 people |
| Camera | 12 MP, 30 fps, **120° HFOV**, 95° VFOV, 5× digital zoom, fixed focus | |
| Mics | 4-element beamforming array + front-facing mics for speaker tracking; 1 analog mic input; 1 PoE port for one Cisco IP mic | **Max external mic count not published → `null`** |
| Speakers | Stereo, 2 full-range drivers, 100 Hz–20 kHz (±3 dB), 93 dB SPL max | |
| Displays | **Up to 2** screens | |
| Video in | 1 × HDMI, 1 × USB-C | |
| Video out | 2 × HDMI (up to 3840×2160 @ 60 fps), 1 × DisplayPort/USB-C | |
| USB | 1 × USB-A in, 1 × USB-A out, 1 × USB 2.0 Type-A, 1 × micro-USB service | |
| Network | 1 × Ethernet LAN (RJ-45, 100/1000); 1 × Ethernet PoE (RJ-45) for **Room Navigator direct pairing** | |
| BYOD (USB-C) | One USB-C cable carries camera, mics, speakers and content; display extension up to **3840×2160 @ 30 fps**; laptop needs **DisplayPort Alt Mode** | |
| **Laptop charging over USB-C** | **Not published → `null`** | UI: "! Laptop charging over the bar's USB-C isn't published — plan a table power outlet or confirm with Cisco." |
| Platforms | Cisco RoomOS 11+ (native Webex + interop with Teams, Zoom, Meet); **native Microsoft Teams Rooms** | Cisco runs Teams Rooms on Android on top of RoomOS |
| Controller | **Cisco Room Navigator** (table stand or wall mount), direct over the PoE port. BYOD SKU ships without one; adding one later converts it to a standard Room Bar | Converting back to BYOD needs a factory reset |
| External mics | Cisco Table Microphone Pro (`CS-MIC-ARRAY-T=`), Ceiling Microphone Pro (`CS-MIC-CLGPRO=`, carbon `CS-MIC-CLGPRO-C=`), Table Microphone with jack (`CS-MIC-TABLE-J=`) | Max count not published |
| Power | 100–240 VAC 50/60 Hz, 12 V DC in, peak 86 W, PSU `PSU-12VDC-86W`; 14.3 W in a meeting, 8.2 W idle, 7 W networked standby | |
| Mounting | Wall/screen mount, above or below the display; can be inverted when mounted below | |
| Dimensions | **21 in (53.4 cm) W × 3.2 in (8.2 cm) H × 2.5 in (6.4 cm) D**, 3.3 lb (1.5 kg) | Use for the 3D model |
| Part numbers | Room Bar: `CS-BAR-T-K9`, `CS-BAR-W-K9`, `CS-BAR-T-C-K9`, `CS-BAR-W-C-K9`, `CS-BAR-NR-K9` · Room Bar BYOD: `CS-BAR-L-UK9`, `CS-BAR-C-UK9`, `CS-BAR-NR-L-UK9` · Mount kit: `CS-BAR-MOUNT-KIT-…` (confirm full SKU on data sheet) | `NR` = no-radio version |
| MTR certification | Listed on Microsoft's Teams Rooms on Android certified-devices page | Fill B2 fields from that page |
| Field notice | **FN74300 — "Cisco Room Bar is Shutting Down Due to Overheating – Replace on Failure"** (Oct 10, 2025) | Add under `field_notices` (B6) |

#### Catalog stub (`data/products/cisco-room-bar.yaml`)
```yaml
id: cisco-room-bar
brand: Cisco
model: Room Bar
category: video-bar
status: active
variants:
  - { id: cisco-room-bar-byod, model: Room Bar BYOD, controller_included: false }
coverage:
  max_seats_builtin_mics: 5
  max_distance_builtin_mics_m: 3
  needs_external_mic_above_seats: 5
  source: https://www.cisco.com/c/en/us/products/collateral/collaboration-endpoints/webex-room-series/webex-room-bar-ds.html
  verified: null              # set when you confirm
modes: { byod: true, mtr: true, mtr_platform: "Teams Rooms on Android (on RoomOS)" }
displays: { max: 2, max_in_byod_only: null }   # confirm BYOD-only screen count
table_connectivity:
  type: usb-c-direct-to-bar
  laptop_requirement: "USB-C with DisplayPort Alt Mode"
  laptop_charging_w: null     # not published
companions:
  controller: { model: Cisco Room Navigator, connection: "PoE RJ-45 direct to bar" }
  mics:
    - { model: Cisco Table Microphone Pro, part: CS-MIC-ARRAY-T=, max: null }
    - { model: Cisco Ceiling Microphone Pro, part: CS-MIC-CLGPRO=, max: null }
    - { model: Cisco Table Microphone (jack), part: CS-MIC-TABLE-J=, max: null }
field_notices:
  - id: FN74300
    title: "Cisco Room Bar is Shutting Down Due to Overheating - Replace on Failure"
    date: 2025-10-10
    url: https://www.cisco.com/c/en/us/support/collaboration-endpoints/webex-room-bar/model.html
mtr_certification: { android_certified: null, android_version: null, cert_end_date: null,
  source: https://learn.microsoft.com/en-us/microsoftteams/devices/certified-hardware-android, verified: null }
three_d: { width_in: 21, height_in: 3.2, depth_in: 2.5, label: "Cisco Room Bar" }
```

#### Engine rules for Cisco Room Bar
- [x] Huddle (≤4) and Small (≤6): eligible. ≤5 seats on built-in mics; **6 seats → add 1 Table Microphone Pro**.
- [x] Medium (7–12): eligible **only with** external mic(s); mark external-mic count as an estimate (max not published).
- [x] Large: rule out ("Made for huddle/small rooms").
- [x] MTR mode → BOM adds **Cisco Room Navigator (table stand)** and uses the Room Bar SKU, not Room Bar BYOD.
- [x] BYOD mode → BOM uses **Room Bar BYOD**; no Extend-style table box; table item = "USB-C cable, laptop to bar (length per run)" + "i laptop needs DP Alt Mode" + "! charging not published".

#### Setup notes to show in the app's device-details panel (BYOD SKU)
From Cisco's Room Bar BYOD admin guide:
1. Connect the display by HDMI and the laptop to the USB-C port.
2. Connect the network cable, then set an admin password.
3. Optional: register to Webex from the device web interface with a 16-digit activation code from Control Hub.
4. Optional: set up Wi-Fi from the web interface (network cable must be connected to access all Wi-Fi settings).

#### Manuals & guides (link these in the device-details panel)
| Doc | URL |
|---|---|
| Room Bar data sheet | https://www.cisco.com/c/en/us/products/collateral/collaboration-endpoints/webex-room-series/webex-room-bar-ds.html |
| Room Bar BYOD admin guide | https://help.webex.com/article/xb5vyl |
| Room setup & installation (Cisco Room/Desk devices) | https://help.webex.com/ng9h54cb/#id_134869 |
| Room Series install guides (includes "Cisco Room Bar Installation Guide" PDF) | https://www.cisco.com/go/panorama-installation |
| Room Navigator install guides (table stand / wall mount) | https://www.cisco.com/c/en/us/support/collaboration-endpoints/webex-room-navigator/products-installation-guides-list.html |
| Room Navigator setup | https://www.cisco.com/c/en/us/support/docs/collaboration-endpoints/webex-room-navigator/217265-how-to-setup-a-webex-room-navigator.html |
| Cisco small collaboration room design guide | https://www.webex.com/content/dam/www/us/en/documents/workspaces/pdf/cisco-design-guide-small-collaboration-room.pdf |
| Cisco devices for Microsoft Teams Rooms (adoption/how-tos) | https://adopt.webex.com/deploy-and-manage/devices/microsoft-teams-rooms |
| Room Bar support page (field notices, API refs) | https://www.cisco.com/c/en/us/support/collaboration-endpoints/webex-room-bar/model.html |
| Power consumption paper | https://www.cisco.com/c/dam/en/us/td/docs/telepresence/endpoint/technical-papers/cisco-collaboration-devices-power-consumption-management.pdf |

- **Checkpoint:** 4-seat BYOD room → Cisco Room Bar BYOD appears with ✓ mic coverage, `i` DP Alt Mode, `!` charging not published. 8-seat MTR room → Cisco appears only with Table Mic Pro in the BOM, plus Room Navigator.

#### Next Cisco step (research, not yet)
- [x] **Cisco Room Bar Pro** — medium rooms, up to 3 screens, single USB-C BYOD, native Teams Rooms. Data sheet: https://www.cisco.com/c/en/us/products/collateral/collaboration-endpoints/webex-room-series/room-bar-pro-ds.html · BYOD admin: https://help.webex.com/article/dv34gx · Medium room design guide: https://www.webex.com/content/dam/www/us/en/documents/workspaces/pdf/cisco-design-guide-medium-collaboration-room.pdf

---

### C2. Logitech Rally Bar 2 + Rally Mic Pod 2 + Tap IP 2  ⏳ add as `announced`
- [x] Add with `status: announced` until ship date is confirmed with a distributor.
- Known from Logitech's product page: USB-C 1 × USB 3.2 with **DP Alt Mode**, 2 × USB-A 3.2, 3.5 mm line out, 1 GbE, **1 × Logitech Link (RJ45)** for mic pods/cameras over category cable; dimensions 860 × 97 × 93 mm, 4.8 kg; part numbers Graphite `960-001795`, Off-White `960-001815`; modes Android, PC, BYOD; built on Microsoft MDEP.
  - https://www.logitech.com/en-my/products/video-conferencing/room-solutions/rally-bar-2.html
- Room fit: Logitech positions it from former Rally Bar Mini rooms up to **15–18 people** (stated at a Logitech partner event — confirm on Logitech's own spec sheet).
- [x] Mic pickup range, mic-pod max count, Extend compatibility with Rally Bar 2 → **`null` until published**.
- [x] Companions: Rally Mic Pod 2 (gen 2), Tap IP 2, Tap Scheduler 2. Announcement: https://hub.sync.logitech.com/learn/post/introducing-logitech-s-next-gen-teams-rooms-solutions-built-on-the-Iqoum89KDQHvhtt

### C3. Neat Bar 2 / Neat Bar Pro  🔍 research next
- Single USB-C BYOD; Teams Rooms on Android; **BYOD-only without Neat Pad = single screen** (use B4 field).
- Neat says a single USB-C cable carrying data and power is needed — **laptop charging wattage not found → `null`**.
- Sources: https://neat.no/bar-2 · https://support.neat.no/device/bar-2/faqs/ · BYOD setup: https://support.neat.no/article/how-to-set-up-your-bar-gen-2-board-50-for-byod-mode/

### C4. Jabra PanaCast 50 Video Bar System  🔍 research next
- Android all-in-one, certified for Teams Rooms and Zoom Rooms; 180° camera; PanaCast Control touch tablet.
- **Single-cable USB-C table BYOD not confirmed** → treat like Poly (laptop at the bar) until verified.
- Sources: https://www.jabra.com/panacast-50-video-bar-system · Tech spec PDF: https://www.jabra.com/_/media/Jabra_VXi_Product-Documentation/Jabra-PanaCast-50-VBS/Tech-specs/RevE/EN-PanaCast-50-VBS-TechSpec_EMEA-SKUs-13082025.pdf

---

## Section D — Schematic / drawing-set fixes

> Reviewed set: AV-101, AV-201, AV-301, AV-302 for the 8-seat BYOD Rally Bar Mini room.
> **Keep what works:** sheet numbering and title blocks, "planning drawing · not for construction", device tags (VB-01, MON-01, TX-01…), signal-prefixed cable IDs (V/N/P/C), the four zones including "Building (by others)", and the cable schedule's **Basis** column (estimate / catalog / not stated). Don't regress any of these.

### D1. Raceway contents — separate power from low-voltage  🔴 correctness / code
- **Problem:** AV-201 (cable riser) and AV-302 (infrastructure table) say the table-to-wall raceway **"carries N102, P104"**. P104 is the AC cord from the USB-C power adapter (PSU-01) to the **table** receptacle (REC-02) — it never travels to the wall. Also, line-voltage power and low-voltage cabling must not share a raceway without a divider.
- [x] Raceway contents are computed from cables whose endpoints are in **different zones**, excluding any cable with `signal: power` where both ends are at the table.
- [x] Never place `signal: power` (AC) in the same raceway as low-voltage cables. If the generator ever would, emit a warning instead.
- [x] Change the AV-201 riser label and AV-302 row to: **"≈ 17 ft; carries N102"**.
- [x] Add AV-302 general note: **"Power to table receptacle (REC-02) by electrical contractor in a separate raceway per local code."**
- **Checkpoint:** 8-seat BYOD Rally Bar Mini → raceway lists N102 only; the new note appears.

### D2. HDMI cable grade for 4K60  🔴 correctness
- **Problem:** V101 and V102 are specified as **"HDMI, high speed"**. The Extend RX output is **HDMI 2.0 4K60 4:4:4** (Logitech Extend spec), which needs 18 Gbps. Standard "High Speed" HDMI is rated for 10.2 Gbps and can drop out or downscale at 4K60.
  - Source: https://logitech.com/en-gb/products/video-conferencing/accessories/extend-byod-connection.html
- [x] Add `hdmi_rate` to each device's HDMI ports (e.g. `4K60-444`, `4K30`) from datasheets.
- [x] Cable-type rule: any HDMI run where either end is 4K60 → **"Premium High Speed HDMI (18 Gbps, certified)"**. Otherwise "High Speed HDMI".
- [x] Add AV-302 note: **"Use certified HDMI cables rated for the signal; field-test each run at the display's native resolution."**
- **Checkpoint:** V101 and V102 both read "Premium High Speed HDMI (18 Gbps, certified)".

### D3. C101 table USB-C cable length is published
- **Problem:** C101 (laptop → Extend TX) shows length **"—" / basis "not stated"**. Logitech lists the included cable as **USB-C to USB-C 3.2 Gen 1, 1.5 m**.
  - Source: https://www.logitech.com/en-au/products/video-conferencing/accessories/extend-byod-connection.html
- [x] C101: cable type **"USB-C to USB-C 3.2 Gen 1 (included with Extend)"**, length **≈ 5 ft (1.5 m)**, basis **catalog**.
- [x] Generic rule: when a kit's in-box cable is in the catalog, use it for that run instead of "not stated".

### D4. Bar-to-display clearance on the elevation (AV-201)
- **Problem:** Elevation uses fixed defaults — bottom of display **51"**, lens centerline **48"**. That leaves ~3" for half the bar height plus its mount, which may not fit. The 48" lens height itself is a good choice (near seated eye height, so far-end sees people straight-on); keep it as the default.
- [x] Add to each bar: `height_in`, `mount_offset_in` (from datasheet / mount spec; `null` if unpublished).
- [x] Compute: `bottom_of_display = lens_centerline + bar_height/2 + mount_offset + clearance (default 1")`, round up to the nearest inch. **Raise the display, not the camera.**
- [x] If `height_in` is `null`, keep the default but show on the sheet: **"Verify bar height and mount clearance on site."**
- [x] Unit test: a bar whose top edge would overlap the display bottom → elevation pushes the display up and the dimension updates.
- **Checkpoint:** Rally Bar Mini elevation shows a non-overlapping bar and a computed bottom-of-display dimension.

### D5. Network notes for IT (AV-302)
- [x] N101 note: **"Bar LAN to owner network; port VLAN per owner IT standards (AV/IoT VLAN recommended)."**
- [x] AV-302 general note: **"Provide DHCP (or reservation) for AV devices. Allow outbound access per the manufacturer's network requirements document; see catalog link."**
- [x] Catalog: add `network_requirements_url` per brand (Logitech Sync, Yealink, Poly Lens, Cisco Control Hub). **Link the manufacturer document — do not hard-code port lists.**

### D6. Extend Cat6a run — homerun / patching note
- Current N102 note "Up to 100 m per datasheet" is correct for Cat6a; Logitech lists **up to 60 m with Cat5e/6**.
- [x] Add both limits to N102's note: **"Cat6a up to 100 m; Cat5e/6 up to 60 m (Logitech)."**
- [x] Research: confirm in Logitech's Extend installation guide whether patch panels/couplers are allowed in the TX↔RX run. Put the confirmed wording on the drawing; until confirmed: **"Direct homerun recommended; verify patching per Logitech Extend installation guide."**

### D7. Recessed box behind the display
- [x] AV-201 elevation and AV-302: change **"2-gang box behind display"** to **"Recessed 2-gang power/data box behind display"** so the display mounts flush.

### D8. Power-supply values need sources
- [x] P101 (Rally Bar Mini PSU "100-240V in, 19V 4.74A out") and P105 (Extend RX PSU "48V 0.5A") are marked **catalog**. Make sure each has a `source:` URL in the YAML. If not found on the datasheet, change basis to **not stated** and remove the values.

### D9. Drawing-set polish
- [x] **AV-101 layout:** the diagram uses the top ~half of the sheet. Scale it to fill the drawing area; port labels are hard to read on screen.
- [x] **AV-001 cover sheet:** project info, sheet index (AV-001, AV-101, AV-201, AV-301, AV-302), signal legend (move/duplicate from AV-302), abbreviations (BYOD, MTR, PD, DP Alt Mode, NTS, REC, TX/RX), general disclaimer.
- [x] **Revision block** in every title block: `Rev | Date | Description` (start at Rev A, auto-dated). Store the revision in the URL/state so a re-printed set keeps its rev.
- [x] **Sheet footer:** "Sheet X of N" on every sheet.
- [x] **Print check:** "Print / save PDF" produces one sheet per page, landscape, no title block split across pages.

### D10. Regression tests for the drawing set
- [x] Snapshot test of the generated cable schedule for 3 fixtures: 4-seat BYOD (Huddle), 8-seat BYOD (Rally Bar Mini + Extend), 8-seat MTR 2 displays.
- [x] Assertions: every cable has a `basis`; no AC cable in a raceway with low-voltage; every 4K60 HDMI run is Premium High Speed; every device tag referenced in the schedule exists on AV-101.

---

## Suggested commit order

| # | Commit | Tasks |
|---|---|---|
| 1 | `fix(catalog): publish Poly A2 mic limits` | A1 |
| 2 | `feat(catalog): mic-pod generation + compatibility check` | A2 |
| 3 | `fix(catalog): verify Logitech and Yealink mic ranges` | A3, A4 |
| 4 | `fix(schematic): separate AC power from low-voltage raceway` | D1 |
| 5 | `fix(schematic): specify Premium High Speed HDMI for 4K60 runs` | D2 |
| 6 | `fix(schematic): use catalog length for Extend table cable` | D3, D8 |
| 7 | `docs(ui): clarify Yealink and Poly table USB-C wording` | A5, A6, B1, B3 |
| 8 | `feat(engine): MTR certification end-date warning` | B2 |
| 9 | `feat(catalog): status, byod-only displays, field notices` | B4, B5, B6 |
| 10 | `feat(seo): meta description and Open Graph tags` | B7 |
| 11 | `feat(schematic): computed display/bar clearance on elevation` | D4 |
| 12 | `docs(schematic): network, Extend run and recessed box notes` | D5, D6, D7 |
| 13 | `feat(schematic): cover sheet, revision block, sheet numbering` | D9 |
| 14 | `test(schematic): drawing-set regression fixtures` | D10 |
| 15 | `feat(catalog): add Cisco Room Bar and Room Bar BYOD` | C1 |
| 16 | `feat(catalog): add Logitech Rally Bar 2 (announced)` | C2 |

C3 and C4 stay as research until their open fields are confirmed.

---

## Revision history

| Rev | Date | Description |
|---|---|---|
| A | 2026-12-16 | Catalog review: data fixes, warnings/fields, Cisco Room Bar, Rally Bar 2, Neat/Jabra research |
| B | 2026-12-16 | Added Section D: drawing-set fixes (raceway, HDMI grade, cable lengths, elevation clearance, IT notes, polish, tests); reordered commits |
