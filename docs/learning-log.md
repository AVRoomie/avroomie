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
