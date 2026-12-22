# PROJECT SPEC — AVRoomie

> **Status:** Planning, v0 draft
> **Owner:** Jonathan Romero
> **Type:** Source-available web app (GitHub), free to use online
> **Purpose of this doc:** The brief Claude Code uses to scaffold, build, and *teach* this project. Read sections 1–4 before writing any code.

**Name:** AVRoomie (repo slug: `avroomie`)

---

## 1. Mission

A free, source-available, brand-neutral web app that helps AV techs, designers, and clients plan **corporate conference rooms** (huddle through large). The user enters room dimensions and/or seat count. The app recommends a video bar, shows the room in **interactive 3D**, explains how everything connects, and produces a bill of materials with links to buy or to find an AV vendor.

**Why it's needed:** each manufacturer's configurator covers only its own products. No neutral tool compares bars across brands *and* shows the cabling and connectivity.

---

## 2. Scope

### In scope (v1)
- Room types: **huddle, small, medium (up to ~12 seats), large** conference rooms
- One rectangular table (boat-shaped table is a stretch goal)
- **One or two displays**
- Two operating modes: **BYOD** (bring your own device) and **MTR** (Microsoft Teams Rooms appliance)
- Video bars from: **Logitech** (Rally Bar, Rally Bar Mini, Rally Bar Huddle), **HP/Poly** (Studio bar series), **Jabra** (PanaCast 50), **Crestron** (video bar, model TBD), **Yealink** (MeetingBar series, model TBD)
- Companion devices: table mic pods, room touch controller/tablet (brand-matched), Logitech Extend where applicable, table connectivity
- **Table connectivity is USB-C only**, ideally a single cable that also charges the laptop (see §9)
- Bill of materials (BOM) with export
- "Where to buy" / "Find an AV partner" links

### Out of scope (for now)
- Custom boardrooms, divisible rooms, DSP-based systems (Q-SYS, Biamp, etc.)
- Ceiling mics/speakers, PTZ cameras, control systems
- Zoom Rooms / Google Meet appliance modes (candidate for a later version)
- User accounts, cloud saving, backend servers
- Pricing (prices change too often to maintain; link out instead)

---

## 3. Users

| Persona | Need |
|---|---|
| **AV tech / field engineer** | Quick, defensible recommendation at a site survey; cabling picture for the install |
| **AV designer / integrator** | Fast first-pass design and BOM to start a proposal |
| **Client / facilities / IT** | Understand what they're buying and why, without AV jargon |

The UI must work for both experts and non-experts: plain language first, technical detail one click deeper.

---

## 4. User Flow

```
1. ROOM INPUT ──▶ 2. RECOMMEND ──▶ 3. 3D ROOM ──▶ 4. CONNECTIVITY ──▶ 5. BOM ──▶ 6. WHERE TO BUY
```

1. **Room input:** dimensions, seat count, or both (§5)
2. **Recommendation:** ranked list of compatible bars, each with a "why this fits" explanation. User selects one.
3. **3D room:** generated table, chairs, display(s), selected bar, table cubby, mic pod(s), tablet. Orbit, zoom, and click a device for details.
4. **Connectivity:** cable runs drawn in 3D plus a 2D signal-flow diagram, with cable types labeled
5. **BOM:** every device and cable, with quantities. Export to PDF and CSV.
6. **Where to buy:** manufacturer "where to buy" and partner-locator links

The user can go back to any step and change something. Every later step updates to match.

---

## 5. Room Input

**At least one of** dimensions or seat count is required. Both is best.

| Field | Required | Notes |
|---|---|---|
| Length, width | One of these *or* seat count | Feet or meters (toggle) |
| Ceiling height | Optional | Default value; used for display mounting height in 3D |
| Seat count | One of these *or* dimensions | Integer |
| Number of displays | Yes | 1 or 2 |
| Mode | Yes | BYOD or MTR |
| Display wall | Optional | Which short wall holds the display(s); default = front |

### Estimation logic
- **Seat count only** → estimate typical room dimensions and table size from the tier tables (§6)
- **Dimensions only** → estimate the seat capacity
- **Both** → validate them. If the seat count doesn't fit the room, show a warning ("12 seats in a 10×12 ft room is tight") but let the user continue.

The UI must always show which values are **user-entered** and which are **estimated**.

---

## 6. Room Tiers (configurable data)

Tiers live in `data/room-tiers.json`, **not hard-coded**. The tier boundaries are **AVRoomie's own defaults**, not manufacturer facts. The seat ranges were checked against Yealink and Cisco sources on 2026-12-22 (URLs in the data file); the display and mic pod counts are **not validated yet**.

| Tier | Seats (default) | Typical display count | Mic pods (default) |
|---|---|---|---|
| Huddle | 2–4 | 1 | 0 |
| Small | 5–6 | 1 | 0 |
| Medium | 7–12 | 1–2 | 1 |
| Large | 13–20 | 1–2 | 2 |

Mic-pod counts follow the owner's design rule (medium = 1, large = 2). Each product's actual coverage and expansion limits come from the catalog (§8) and override these defaults when they're stricter.

---

## 7. Recommendation Engine

A transparent, rules-based engine. No AI or ML in v1: every recommendation must be explainable and traceable to catalog data.

**Step 1: Filter.** Remove products that fail a hard requirement:
- Room exceeds the product's coverage (catalog value, sourced)
- Mode not supported (BYOD / MTR)
- Display count not supported in the chosen mode
- Required companion devices don't exist

**Step 2: Score.** Rank what remains:
- How well the room fits the product's ideal range (not too small for the product, not at its limit)
- Simpler BOM (fewer extra components)
- Expandability for this tier (e.g. mic pod support)

**Step 3: Explain.** Each result shows plain-language reasons:
> ✅ Covers rooms up to *[catalog value]* · ✅ Supports MTR · ✅ Supports 2 displays in MTR · ⚠️ Needs 1 mic pod for the back of the table

**Rules:** No brand favoritism. Scoring weights live in config. If nothing fits, say so clearly and explain why.

### Display sizing
- Size displays from the **farthest viewer distance**, using **AVIXA DISCAS** (Display Image Size for 2D Content in Audiovisual Systems) as the reference standard
- Implement only from the published standard. Until the formula is verified, use a clearly labeled placeholder rule and show a "sizing is approximate" note in the UI.
- Output: recommended diagonal, rounded to common commercial TV sizes, with "why" text

---

## 8. Product Catalog (data, not code)

One YAML file per product in `data/products/`. **Every spec field needs a source URL and a verified date.** If a value isn't verified, it stays `null`, and the engine treats `null` as "unknown", never as "supported".

### Example schema (values intentionally TBD)

```yaml
id: logitech-rally-bar-mini
brand: Logitech
model: Rally Bar Mini
category: video-bar
status: active            # active | discontinued
coverage:
  max_room_length_ft: null   # TBD — fill from manufacturer spec
  max_seats: null
  source: https://...        # manufacturer spec page
  verified: null             # YYYY-MM-DD
modes:
  byod: null                 # true/false, sourced
  mtr: null
  mtr_compute: null          # e.g. "appliance" | "external-pc" — sourced
displays:
  max_in_byod: null
  max_in_mtr: null
  source: https://...
ports:                       # list physical I/O from spec sheet
  - { type: null, qty: null, notes: null }
companions:
  mic_pods: { supported: null, model: null, max: null }
  controller: { model: null, connection: null }   # e.g. Logitech Tap IP
  table_connectivity: { options: [] }              # see §9
  extend_kit: { model: null, notes: null }        # e.g. Logitech Extend
mounting: { options: [] }   # wall / display mount / table
where_to_buy:
  manufacturer: https://...
  partner_locator: https://...
three_d:
  model_file: models/generic-bar-medium.glb       # generic, not manufacturer CAD
  label: "Rally Bar Mini"
```

### Catalog contribution rules
- One product per file. Every PR that changes a spec must include the source link.
- A CI check fails the build if a non-null spec has no `source` field.
- Products with `status: discontinued` are hidden by default.

---

## 9. Table Connectivity — USB-C Only

**Requirement:** the only connection at the table is **USB-C**, ideally one cable that carries video/content, USB (camera, mic, speaker for BYOD), **and charging power for the laptop**.

**Engineering note (verify per brand before shipping):** laptop charging over USB-C requires **USB Power Delivery (PD)** from something in the signal chain. A video bar's own USB-C port may **not** supply laptop-class PD. Depending on the product, the solution may be a table connectivity box, a USB-C switcher/dock with PD, or a manufacturer extension kit. For each bar, the catalog must record:

- Which component provides the table USB-C connection
- Whether that path supplies PD, and at what wattage (sourced)
- Cable-length limits and whether an extender is required (sourced)

If a configuration **can't** charge the laptop, the app must say so ("content share works; laptop charging requires X").

---

## 10. Connectivity View

Two views of the same data:

1. **3D cable runs:** lines from table cubby → under-table / in-wall path → display wall → bar, display(s), power. Hover a line to see the cable type.
2. **2D signal-flow diagram:** auto-generated block diagram (device → port → cable type → device). Exportable as an image.

### Cable categories (color-coded consistently in both views)
| Color | Category |
|---|---|
| TBD | Video (HDMI) |
| TBD | USB (USB-C, USB-A/B) |
| TBD | Network (Cat6) |
| TBD | Power |
| TBD | Proprietary / extension (e.g. extension kits) |

Every connection comes from catalog port data. **No invented pinouts or cable specs.**

---

## 11. Modes: BYOD vs MTR

| | BYOD | MTR |
|---|---|---|
| What runs the meeting | The user's laptop (any platform) | Microsoft Teams Rooms system in the room |
| Table | USB-C to laptop | Touch controller (brand-matched) + USB-C for content/BYOD where supported |
| App shows | "Plug in and your laptop uses the room camera, mics, and speakers" | Controller, compute (appliance or external), network drop, licensing note |

**MTR licensing:** show a note that Teams Rooms licensing is required and link to Microsoft's official page. Name the tier rules that change the design (Basic free for up to 25 rooms; dual screen needs Pro), checked against that page (`MTR_LICENSING.verified` in recommend.ts). **Never state prices in-app** (they change). (Updated 2026-12-17 per the site review; was: no tiers.)

---

## 12. Two-Display Rooms

- Only offer two displays when the selected bar + mode supports it (catalog-driven)
- The 3D scene places the displays side by side on the display wall, with the bar centered
- The BOM adds the second display, its cable, and any required adapter/output component
- The connectivity view shows both video paths

---

## 13. 3D Scene

- **Generated procedurally** from room data. No hand-modeled room per configuration.
- **Generic, stylized device models** (clean bar, TV, pod, tablet shapes) labeled with the product name. **No manufacturer CAD files or logos** unless the license explicitly allows it.
- Controls: orbit, zoom, pan, reset view, preset camera angles (front, top-down, seated view from far chair)
- Click a device → side panel with name, purpose, connections, link
- Toggle layers: furniture / AV devices / cable runs / labels
- Performance target: smooth on a mid-range laptop and an iPad

---

## 14. Bill of Materials

- Line items: bar, display(s), mounts, mic pod(s), controller, table connectivity, extension kits, cables (type + quantity; length estimated from room dimensions, marked as estimate), network drops, power notes
- Each line: item, qty, purpose (plain language), link
- Export: **CSV** (for quoting tools) and **PDF** (client-facing summary with a 3D snapshot + signal-flow diagram)
- Disclaimer in exports: "Planning estimate. Verify with a certified AV integrator before purchase."

---

## 15. Where to Buy

- Manufacturer "where to buy" and partner-locator pages, stored per product in the catalog
- **No affiliate links in v1.** The tool stays neutral. Revisit later as an explicit, disclosed decision.
- Optional: a generic "Find an AV integrator" link (e.g. AVIXA member directory, if appropriate; verify the link)

---

## 16. Architecture

| Layer | Choice | Why |
|---|---|---|
| Language | **TypeScript** | Type safety; catches catalog/schema errors early |
| UI framework | **React** + **Vite** | Huge ecosystem, fast dev server |
| 3D | **Three.js** via **React Three Fiber** + **drei** | Declarative 3D in React; drei gives camera controls, labels |
| Diagrams | **React Flow** (or Mermaid) | Auto-layout signal-flow diagrams |
| Data | YAML in `data/`, validated with **Zod** schemas at build time | Contributor-friendly; build fails on bad data |
| State | **Zustand** | Simple global store for room config |
| Export | CSV (native), PDF (e.g. jsPDF or similar, choose at build time) | |
| Tests | **Vitest** (unit, engine logic), **Playwright** (end-to-end) | |
| Hosting | **GitHub Pages** | Free, static, no server |
| CI | **GitHub Actions** | Lint, type-check, test, validate catalog, deploy |

### Proposed repo structure
```
/
├── README.md
├── LICENSE
├── CONTRIBUTING.md
├── CODE_OF_CONDUCT.md
├── SECURITY.md
├── CLAUDE.md                 # teaching-mode instructions (§20)
├── docs/
│   ├── PROJECT-SPEC.md       # this file
│   ├── decisions/            # architecture decision records (ADRs)
│   └── learning-log.md       # what Jonathan learned, per session
├── data/
│   ├── room-tiers.json
│   ├── scoring.yaml
│   └── products/*.yaml
├── public/models/*.glb       # generic 3D models
├── src/
│   ├── engine/               # recommendation + sizing logic (pure TS, no UI)
│   ├── catalog/              # schema + loaders
│   ├── scene/                # 3D components
│   ├── diagram/              # signal-flow
│   ├── bom/                  # BOM + export
│   ├── ui/                   # pages, forms, panels
│   └── store/
├── tests/
└── .github/
    ├── workflows/
    └── ISSUE_TEMPLATE/       # bug, feature, "product data correction"
```

**Key design principle:** `src/engine/` is pure logic with **no UI or 3D imports**. It can be tested on its own and reused later (CLI, API, other front ends).

---

## 17. Security & Privacy

Also a portfolio piece for AV + cybersecurity:

- **No backend, no accounts, no data collection.** All processing happens in the browser.
- No analytics or trackers in v1. If added later, privacy-respecting and disclosed.
- **Content Security Policy** set for the deployed site
- **Dependabot** for dependency updates; `npm audit` in CI
- **SECURITY.md** with a vulnerability reporting process
- Pin GitHub Actions to commit SHAs; least-privilege workflow permissions
- Optional: generate an **SBOM** (software bill of materials) per release
- Catalog/YAML parsed with safe loaders only (no code execution from data files)

---

## 18. Legal

- **Code license:** PolyForm Noncommercial 1.0.0, so the project is **source-available, not open source** (decided 2026-12-12, to keep a commercial future open; was MIT until commit a4eebde). Copyright: Jonathan Romero. The hosted site stays free for anyone, including for paid AV work.
- **Contributions:** no outside code for now; issues and sourced data corrections are welcome. Accepting code later needs a contributor license agreement first, so the project can still be licensed commercially.
- **Catalog data license:** same as the code (CC BY 4.0 was considered; it would allow commercial reuse)
- **Trademarks:** product and brand names used factually to identify products. No logos. README disclaimer: "Not affiliated with or endorsed by any manufacturer. All trademarks belong to their owners."
- **Planning-only disclaimer:** not a substitute for a site survey or a certified integrator

---

## 19. Roadmap

| Version | Delivers | Done when |
|---|---|---|
| **v0.0 — Setup** | Repo, tooling, CI, license, README, CLAUDE.md | CI passes on an empty app deployed to GitHub Pages |
| **v0.1 — Brains** | Room input, tiers, catalog (2–3 products verified), recommendation engine, basic BOM table | Seat count or dimensions in → ranked, explained recommendation out; engine unit tests pass |
| **v0.2 — 3D Room** | Procedural room: table, chairs, display, bar, cubby; camera controls | Room changes size live as inputs change |
| **v0.3 — Connectivity** | Cable runs in 3D + 2D signal-flow diagram | Every connection traces to catalog port data |
| **v0.4 — Full Rooms** | MTR mode, two displays, mic pods, controllers, extension kits; all target brands in catalog | All four tiers × BYOD/MTR × 1/2 displays render correctly |
| **v0.5 — Deliverables** | CSV/PDF export, where-to-buy links | A client-ready PDF in one click |
| **v1.0 — Public launch** | Docs polish, contributor guide, demo GIF, announcement | Someone outside the project can use it and contribute a product file |

**Build order rationale:** logic before 3D. If the recommendations are wrong, nice graphics won't save it. If they're right, the tool is useful even before the 3D exists.

---

## 20. Teaching Mode — How Claude Code Works on This Project

> **Update 2026-12-11:** switched to **build mode**: Claude builds and briefly explains, Jonathan owns product/AV decisions and asks for deep dives as wanted. The live rules are in `CLAUDE.md`; the template below is the original teaching-mode version, kept for history.

Jonathan is building this **to learn**. Claude Code acts as **instructor and pair programmer**, not just a code generator. Put this in `CLAUDE.md` at the repo root.

### CLAUDE.md template

```markdown
# CLAUDE.md — Teaching Mode

You are pair-programming with Jonathan, a senior AV professional (10+ yrs corporate AV,
networking, cybersecurity training) who is learning modern web development through this project.
Act as an instructor first, coder second.

## For every task
1. **Explain first.** Before writing code, explain in plain language what we're about to build,
   why, and how it fits the architecture. Use AV analogies when they genuinely help
   (e.g. state store ≈ a DSP's parameter presets; components ≈ rack devices with defined I/O).
2. **Small steps.** Work in small, testable increments. One concept at a time.
3. **Jonathan writes some of it.** For each feature, identify at least one piece Jonathan should
   write himself. Give hints, not the answer, and review his code afterward.
4. **Checkpoints.** After each step, state the expected result and how to verify it
   (command to run, what to look for in the browser, which test should pass).
5. **Name common mistakes** for the concept just introduced.
6. **Commit together.** Suggest a commit message in Conventional Commits format and explain why
   the commit is scoped that way.
7. **Log learning.** At session end, add 3–5 bullets to docs/learning-log.md: concepts covered,
   commands learned, open questions.

## Ground rules
- Never invent product specs. Catalog values need a manufacturer source URL; otherwise null.
- Keep src/engine/ free of UI/3D imports.
- Tests for engine logic are written alongside the code, not later.
- Explain every new dependency before adding it (what it does, why, alternatives).
- Prefer clarity over cleverness. This codebase is also a teaching artifact.
- Follow docs/PROJECT-SPEC.md. If something in it seems wrong, raise it instead of silently deviating.
```

### Suggested session rhythm
1. Review the last learning-log entry (2 min)
2. Pick one roadmap item / GitHub issue
3. Explain → build in small steps → verify → commit
4. Learning-log update + "what's next"

---

## 21. Open Items

- [x] **Name:** AVRoomie (chosen 2026-12-05). npm name `avroomie` was free on that date; confirm GitHub repo/org name when creating the repo.
- [x] **Code license:** PolyForm Noncommercial 1.0.0 (chosen 2026-12-12; replaced MIT)
- [x] **Yealink and Crestron models in scope** (decided 2026-12-18): Yealink MeetingBar A40 and A50. Crestron is not in v1; moved to *Later* below.
- [x] **Logitech Extend** (answered 2026-12-18): a table side (TX) and display side (RX) pair over one Cat6a link; laptop charging up to 100 W with an added USB-C power adapter (not included). Rally Bar 2 support is listed as coming soon. Sources: the Extend entries under `table_connectivity` in `data/products/logitech-*.json`.
- [x] **USB-C table solution per brand, and charging (§9)** (answered 2026-12-18), each sourced in its `data/products/` entry:
  - Logitech: Extend (see above).
  - Yealink: the CTP25 table console's USB-C, 45 W with the kit's 65 W adapter, up to 60 W with a 100 W adapter.
  - Cisco: the laptop connects at the bar's USB-C; charging over it is not stated by Cisco.
  - HP Poly: no first-party table kit.
- [x] **Two displays per bar and mode (§12)** (answered 2026-12-18): each bar's catalog entry; cards say "Drives two displays" where the manufacturer confirms it. In Teams Rooms, dual screen needs a Teams Rooms Pro license (Microsoft's licensing page, `MTR_LICENSING` in `src/engine/recommend.ts`).
- [x] **Large-room seat limit for v1** (decided 2026-12-18): 20 seats, the top of the Large tier.
- [ ] **Validate tier defaults (§6)** against manufacturer guidance and field experience. OPEN; owner: Jonathan.

### Later (deferred, not v1)
- Crestron video bars and room systems.
- AVIXA DISCAS display sizing: deferred (held for later); v1 keeps the viewing-ratio rule of thumb on How it works.
