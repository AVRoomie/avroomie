# Learning Log

## 2026-12-06 — v0.0 Setup, Stage 1 (scaffold)

- **Concepts:** Vite (dev server and bundler), React components, TypeScript type checking; the
  `index.html → main.tsx → App.tsx` chain; hot module replacement; `dist/` as the deployable output;
  content-hashed filenames for cache busting.
- **Exit codes:** `0` = success, anything else = failure. `echo $?` shows the last command's code
  (only in the same shell). `&&` runs the next command only if the previous one succeeded. CI decides
  pass/fail from exit codes.
- **Commands:** `npm install` (creates `package-lock.json`), `npm run dev | lint | build`,
  `git add -A` → `git status` (review) → `git commit -m "subject" -m "body"`, `git log --oneline`,
  `git restore --staged <file>`, `nano`, `code .`.
- **Shell gotchas:** a line break or `;`/`&&` ends a command, spaces don't (three commands on one
  line became one broken `git add`). In Claude Code, a command needs a `!` prefix or it's just a chat
  message.
- **Decisions / open questions:** MIT license confirmed, copyright "Jonathan Romero and AVRoomie
  contributors". Kept oxlint (bundled with create-vite) over ESLint or Biome. Template README still
  needs replacing.

**Next:** Stage 2, CI with GitHub Actions (`.github/workflows/ci.yml`, SHA-pinned actions,
least-privilege permissions, first push). Then Stage 3, deploy to GitHub Pages.

## 2026-12-11 — Recommendations, drawings and 3D (build mode)

- **Built:**
  - Mic pod picker with coverage.
  - Pros and cons for each setup, and clickable alternatives (ruled-out ones too) with "why vs. best fit" comparisons.
  - BOM with CSV, plus a printable parts-list dialog.
  - Display sizing at 55–98", using the 8× image-height rule.
  - Integrator-style drawing set (AV-101 single line, AV-201 elevation and riser, AV-301 cable schedule). It opens in a new tab and prints as 3 tabloid sheets.
  - Isometric room graphics with a scroll-reveal animation.
  - three.js 3D room (lazy-loaded) with orbit, labelled mic coverage, and click-to-focus device cards.
- **Decisions (Jonathan):**
  - Mounting standard: lens 48" AFF, display bottom 51" AFF, ceiling 9'-0".
  - Rally Mic Pod pickup is 15 ft (current datasheet).
  - Pods daisy-chain via the Rally Mic Pod Hub, max 2 hubs. Rally Bar Mini takes up to 3 external pods; Rally Bar is recommended at 3.
  - Standard rectangular tables only (no U-shape).
  - No new catalog products for now.
  - Room-size chips sit in the stage toolbar instead of the big cards.
  - The client drawing PDF is a style reference only and is never committed.
- **Concepts:**
  - Lazy-loading a heavy dependency into its own chunk (`React.lazy` + `Suspense`).
  - Named `@page` rules, so only the drawing sheets print at 17×11.
  - Driving headless Chrome through the DevTools protocol to test clicks.
  - Painter's order for isometric SVG.
- **Open questions:**
  - Make 3D the default stage tab? (Costs about 150 KB more on the first view.)
  - Coverage fill vs. ring-only when the bar's mics cover the whole floor.
  - Size of devices in the focus view (pods and Tap come in large, displays smaller).

**Next:** Jonathan reviews the 3D focus view and the parts list on the live site, then picks the next feature.

## 2026-12-12 — 3D first, mic coverage circles, device spotlight

- **Built:**
  - 3D is the default tab (first in the toolbar). Browsers without WebGL start on the drawn room.
  - Mic coverage as soft circles that fade with distance: blue = bar mics, orange = mic pods, with faint range rings.
  - Device spotlight: click a device and the room blurs behind a card with the photo on the left and short bullets on the right. Close with ×, Esc or a click outside.
  - Scroll wheel zooms the room only after a click in it, so the page still scrolls past the 3D view.
  - Larger click areas for the touch controller and table USB-C; the controller now faces the room.
  - Extra-microphones picker moved from the setup details to the Room panel, next to the 3D view.
  - New colours: darker blue `#000f3a` (header, headline, selected setup) and white with navy text (side panels, recommendations, cards, pop-ups). White areas only swap CSS variables (top of `src/App.css`).
- **Decisions (Jonathan):** darker blue `#000f3a` and white backgrounds, after trying `#001e62`; mic picker beside the room view; 3D by default; low-opacity coverage circles; real device photos with short info.
- **Two displays:** an estimated room now widens until both displays fit (about 15 ft for large rooms, in line with HP Poly's published sizes). If the room size was entered, the app steps down to the largest pair that fits and says so.
- **Headline:** "Plan your conference room in 3D", centred on one line.
- **How photos work:** `data/device-images.json` links to the manufacturer's own image and page, with a credit. No photo files are stored in the repo. Without a photo, the card shows the 3D model.
- **Mic pod placement:** pods spread along the whole table instead of only the part the bar doesn't reach. Logitech pods follow Logitech's placement guide (first pod within 12 ft of the bar, then 8 ft apart). Pods keep clear of the USB-C box and touch controller. The recommended count now comes from those positions.
- **Rally Mic Pod range (Jonathan):** 15 ft is a diameter, so 7.5 ft each way, per Logitech's placement guide. This replaces the earlier 15 ft each way. Rally Bar's own mics stay at the datasheet's 15 ft, although the guide says up to 23 ft. Rally Bar now recommends 1 pod for 9–10 seats, 2 for 11–16 and 3 for 17–20.
- **Mic Pod Hub:** stays in the schematic and parts list; it will appear in 3D with the cable runs. The schematic now flags pod cables (9.6 ft) that may not reach the hub. The 2 ft table-drop allowance is our estimate, confirmed by Jonathan.
- **Drawing set is now 4 sheets:** on long setups AV-301 was cut off at the bottom, hiding the general notes. AV-301 is the cable schedule; new AV-302 holds requirements, legend and notes.
- **License:** switched from MIT to PolyForm Noncommercial 1.0.0, because Jonathan may turn AVRoomie into a business. Source-available, not open source. Versions up to commit a4eebde stay MIT.
- **Repo security:** `main` can't be force-pushed or deleted; secret scanning, push protection and Dependabot security updates are on; commits use the private GitHub email.
- **Contributions (Jonathan):** no outside code for now, so ownership stays simple. `CONTRIBUTING.md` says so, and GitHub limits pull requests to collaborators. Issues stay open to everyone.
- **Selected vs. best fit:** green border and fill mean "selected" only; best fit is an outlined tag.
- **Open questions:**
  - Manufacturer photo permission: photos are live (Jonathan's decision) without a licence yet. Off switch: `SHOW_PHOTOS` in `src/catalog/images.ts`.
  - No verified photo for the Poly table microphones.

**Next:** cable runs in 3D (v0.3); default table-to-wall cable path still to be decided.

## 2026-12-16 (afternoon): catalog update tasks, Rev B (Jonathan + Clint)

- **Built:** every task in `docs/CATALOG-UPDATE-TASKS.md` sections A, B, D, plus C1 (Cisco Room Bar / Room Bar BYOD) and C2 (Rally Bar 2 + Rally Mic Pod 2), one commit each. Catalog is now 11 bars. New checks: a catalog sanity test (mic accessory on the bar's list; bigger bar with a shorter mic range), drawing-set snapshots, and rules run on every bar in both modes (293 tests).
- **Where the research differed from the task file:**
  - A5: Yealink does publish CTP25 charging: 45 W with the 65 W adapter in the kit (60 W with a 100 W adapter). Used with the datasheet source.
  - A3: Rally Bar's current datasheet (July 2025) says 23 ft, not 15 ft. This replaces our earlier "datasheet 15 ft" decision.
  - C2/B5: Rally Bar 2 is shipping (October 8, 2026), so it is `active`, not `announced`. With Teams Rooms it pairs with Tap IP 2; Logitech says the original Tap IP is not certified with it. Extend support is "coming soon". Mic Pod 2 daisy-chains over shielded Cat6 (2-pod chains documented; up to 4 supported).
  - Bar mounts differ per product. Included: Yealink A40/A50, Rally Bar Huddle, Poly X72, Cisco, Rally Bar 2. Sold separately: Rally Bar, Rally Bar Mini, Poly X32/X52 (clamp only).
- **Engine changes worth knowing:** the display bottom now clears the bar (lens + half bar + offset + 1"), so Rally Bar puts the display at 53" AFF. HDMI grade follows the signal (4K60 or unspecified 4K → Premium High Speed). Cisco is rated by headcount (5 people), not distance.
- **Open questions:** Tap IP 2 part number (not published yet); Rally Bar 2 power rating; whether Cisco's Navigator and IP mic share the one PoE port; how Mic Pod 2 pods 3–4 connect; Poly bar heights (dimensions lack axis order); photos for Cisco Table Mic Pro, Room Navigator and Rally Mic Pod 2.

**Next:** push this batch (waiting on Jonathan), then C3 (Neat) and C4 (Jabra) research.

## 2026-12-17: site review (`docs/SITE-REVIEW-2026-12-17.md`)

- **Built:** every item in the review, one commit each (324 tests). Ranking now puts setups with fewer "!" first, and cards show "Fit score · N to check · specs verified". Cards also gained Teams Rooms certification and licence lines, a camera-framing check (field of view now in the 3D, Room and Plan views), a room-surfaces note, a stale-specs warning and "Report a spec error". The site gained a "How it works" page with a changelog and a ft/m toggle. Drawing sheets open full size on phones. New AV-303 network/IT sheet. Security: CSP meta tag, CodeQL, Dependabot, Scorecard, SECURITY.md.
- **Sourced this session:** camera HFOV for all 11 bars (lens figure, not pan/tilt: Rally Bar 82.1°, not its 132.1° total coverage). CTP25 box cables (7.5 m Ethernet, 1.8 m USB-C) and PoE (802.3af, 15.2 W peak). Tap IP PoE (802.3af Type 1 Class 3, 15.4 W budget), Cat5e UTP AWG24 minimum and the same-subnet pairing rule. Tap IP 2 is Class 3 at 5.1–5.5 W. Injector 952-000074 is listed on logitech.com. Microsoft licensing: Basic is free up to 25 rooms; dual screen needs Pro.
- **Decisions (Jonathan, 2026-12-17):**
  - The PROJECT-SPEC rule "no licence tiers in-app" changed to "tiers yes, prices never" (confirmed by Jonathan).
  - AV-101 shows Tap IP pairing as a dotted "logical link, no cable" line (Jonathan: best for viewers and engineers); dashes already mean cable runs between zones.
  - The Tap IP run is drawn as Cat6 AWG 23–24 while quoting Logitech's Cat5e minimum.
  - ft/m covers the planner only; the drawing set stays in feet and inches (confirmed by Jonathan).
  - The camera check stays as is (Jonathan): today's layouts all pass, with the nearest seats needing 54–62° against an 82° narrowest lens, but it guards any future layout change and each card shows the margin.
- **Open questions:**
  - Tap IP 2 part number (Logitech's hub page looks mistyped).
  - CTP25 PoE class and maximum cable length aren't published.
  - Does A40's CTP25 take power from the bar (as A50's does) or from the network?

**Next:** push (waiting on Jonathan). At push: change the GitHub repo description, turn on private vulnerability reporting and check that CodeQL and Scorecard run.

## 2026-12-17 (evening): site review 2 (`docs/SITE-REVIEW-2-2026-12-17.md`)

- **Built:** all 14 items (340 tests).
  - Mic design margin: AVRoomie's own rule, shown as "(N ft margin)" on each card.
  - Pods are now counted so every seat sits within the margin of the bar or the nearest pod.
  - Camera: table setback per Microsoft, plus a backlight option.
  - A test checks the FOV source for every bar.
  - Device names on drawings; bundle names on cards and the parts list.
  - Units note on the drawing set; far-end voice note for large rooms.
- **Decisions (confirmed by Jonathan the same evening):** 85% margin kept; true sizes kept, with estimated rooms flagged as estimates rather than calibration; pods never exceed the datasheet maximum or its spacing rules; Cisco card title kept (the brand already heads every card).
  - The mic margin is 85% of the rated range (review said about 85–90%), and 75% with reflective surfaces.
  - Generated rooms now put the table 5.25 ft from the display wall (was 4 ft). Microsoft's 1.5 m is camera to table, and the lens sits about 0.3 ft off the wall. Estimated rooms grow 1.25 ft. Seat estimates from an entered room size still use 4 ft, so HP Poly's room classes keep their seat counts.
  - Bundles: Rally Bar + Tap IP (991-000419) and Cisco Room Bar + Room Navigator (CS-BAR-T-K9, from Cisco's ordering table). Yealink A40-031 / A50-031 stay optional kits, since the cards sell the bar with the CTP25 as an add-on.
- **What changed in results:** pod counts went up where bars only just reached.
  - 14-seat Rally Bar + Tap IP: 0 → 2 pods.
  - 12-seat Rally Bars: 0 → 1 pod.
  - 8-seat Poly X32: 0 → 1 pod.
- **Open questions:**
  - Whether 1.25 ft longer estimated rooms feel right in the field.
  - Held for later, by decision: DISCAS, new devices, standards and lifecycle features.

**Next:** push (waiting on Jonathan).

## 2026-12-17 (late): phone fixes after Jonathan's iPhone check

- iPhone Safari's text autosizing enlarged sheet text (sheets are 1500 px scaled down), pushing it past borders; `text-size-adjust: 100%` turns it off. Headless Chrome can't reproduce this, so real-device checks still matter.
- Portrait phones get a "Turn your phone sideways" note above the drawing set.
- Logitech drawings: NET-01 reads "Building LAN · PoE 802.3af", with Logitech's PoE injector 952-000074 as the alternative; other brands keep the plain box.

## 2026-12-22: seat and room-length limits from manufacturer sources

- **Built:** seat limits for Yealink MeetingBar A40 (12) and A50 (15) and Cisco Room Bar and Room Bar BYOD (7), each with its source or field note. Poly room lengths keep their values and now carry their own source and date.
- **Why it matters in AV terms:** a room-type label ("medium") covers a wide span. A seat limit catches the rooms at the top of it, so Room Bar stops at 7 seats and the A50 at 15.
- **Decisions (Jonathan):** Room Bar BYOD uses the Room Bar's limit because the hardware is the same. The spec's tier ranges now match `data/room-tiers.json`.
- **Data note:** the tier boundaries are AVRoomie's own. Default display and mic pod counts are still not validated.
- **Open question:** Rally Bar Huddle, Rally Bar Mini and Rally Bar 2 have no seat limit in the catalog yet.

## 2026-12-22 (later): browser tests with Playwright

- **Built:** `npm run test:e2e` opens the built site in headless Chromium and checks the 3D room, the bar, every drawing sheet and sideways scroll on small screens. The QA agent now runs it.
- **How it sees the bar:** it moves the mouse over the 3D view until the bar's tooltip appears, clicks it, and checks that the picture of the 3D model isn't blank.
- **Decisions (Jonathan):** dev dependency only, exact version, Chromium only, software-drawn WebGL, no pixel-perfect screenshots, not in CI yet.
- **Limits:** manufacturer photos are blocked in the tests, and iPhone Safari still needs a real-device check.
- **Open question:** whether cloud QA runs can download Chromium. If not, they report "3D not checked".

## 2026-12-26: property-based tests for the engine

- **Built:** `src/engine/properties.test.ts`, using fast-check. A normal test checks rooms we picked; a property test generates hundreds of random rooms and checks that a rule holds for all of them. A failure prints the simplest room that breaks the rule and a seed to replay it.
- **Rules covered:** 2 to 20 seats is always exactly one tier; mic pod counts are never negative; the same room on the same day gives the same result; no recommended bar exceeds its seat limit or its rated room length.
- **Why it matters in AV terms:** a bar past its rated seats or length leaves people unheard or out of frame. The length rule covers entered sizes only, because an estimated size warns instead of ruling a bar out.
- **Worth knowing:** results depend on the date (certification end, stale specs), so the repeat test holds the clock still.
- **Gotcha:** in fast-check 5, `fc.assert` returns a promise. Without `await`, the test itself is marked as passed even when the rule is broken. Breaking the engine on purpose is what showed this.
- **Decisions (Jonathan):** fast-check only, dev dependency, exact version.
