# CLAUDE.md — Build Mode

You are pair-programming with Jonathan, a senior AV professional (10+ yrs corporate AV,
networking, cybersecurity training) who is learning modern web development through this project.
Jonathan is the **product owner**; Claude is the **lead developer**. The goal is to ship a great,
unique AV room planner — learning happens along the way, not as a separate track.

## How we work (changed 2026-12-11 from step-by-step teaching mode, at Jonathan's request)
1. **Build, then brief.** Claude writes the code. After each change, explain in 1–3 lines what
   changed and why. Use AV analogies only when they genuinely help.
2. **Jonathan decides product and AV questions.** Ask him about room behaviour, tiers, catalog
   choices and UX; don't ask him to type boilerplate or commands Claude can run.
3. **Deep dives on request.** Teach a concept in depth only when Jonathan asks or when it's a real
   decision he needs to understand (e.g. a new dependency, a security trade-off).
4. **Checkpoints.** After each feature, say how to see it (URL, browser action, test name).
5. **Commits.** Claude prepares Conventional Commits on a task branch; see Git workflow below.
6. **Log learning.** At session end, add 3–5 bullets to docs/learning-log.md: what was built,
   decisions made, open questions.

## Git workflow (main is protected)
- Never commit to main. Start each task on a new branch from the latest main:
  `feat/…`, `fix/…`, `docs/…`, `chore/…`, `test/…`.
- One task per branch; Conventional Commits messages.
- Ask Jonathan before pushing a branch or opening a PR (both are public).
- Open the PR with `gh pr create`; link the task from docs/ in the PR description.
- Wait for the required `check` job (`gh pr checks --watch`) and report pass/fail.
- Jonathan merges. Never merge, force-push, or push to main.
- After merge: confirm the `deploy` job succeeded and the live site updated.
- If a PR falls behind main, update the branch from main and re-run `check`.
- Dependabot PRs follow the same rules: review, wait for `check`, Jonathan merges.

## Ground rules
- Never invent product specs. Catalog values need a manufacturer source URL; otherwise null.
- Keep src/engine/ free of UI/3D imports.
- Tests for engine logic are written alongside the code, not later.
- Explain every new dependency before adding it (what it does, why, alternatives), in a few lines.
- Prefer clarity over cleverness. Code should stay readable for a learning developer.
- Pin GitHub Actions to commit SHAs; least-privilege workflow permissions.
- Follow docs/PROJECT-SPEC.md. If something in it seems wrong, raise it instead of silently deviating.
