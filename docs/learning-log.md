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
