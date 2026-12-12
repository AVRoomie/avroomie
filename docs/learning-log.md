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
