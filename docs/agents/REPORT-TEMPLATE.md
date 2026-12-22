# AVRoomie Agent Report Templates

Every agent uses one of these so the manager (and Jonathan) can read any report the
same way.

---

## Daily (specialist) report

File: `reports/daily/<agent-name>/<YYYY-MM-DD>.md` in the private repo `AVRoomie/avroomie-reports`

```markdown
# <Agent name>: <YYYY-MM-DD>

**Status:** ALL GREEN | WARNINGS | BROKEN | NO CHANGES
**Scope checked:** <what was covered this run, e.g. 11 devices / 4 tiers × 2 bars>
**Run notes:** <anything that limited the run: blocked site, no headless browser>

## Findings

| # | Severity | Area | Finding | Source / evidence | Suggested fix |
| - | -------- | ---- | ------- | ----------------- | ------------- |
| 1 | P1 | <device / sheet / page> | <what is wrong> | <URL, file:line, command> | <one line> |

Severity: **P1** fix now (wrong data a user would act on, broken build or page,
security) · **P2** next · **P3** later / idea / held-for-later.

## Why it matters
<One plain sentence for each P1: what goes wrong in a real room if we don't fix it.>

## No change
<Short list of what was checked and is still correct.>
```

---

## Weekly (manager) report

File: `reports/weekly/<YYYY>-W<ww>-manager.md` in the private repo `AVRoomie/avroomie-reports`

```markdown
# AVRoomie Weekly Report: <YYYY> week <ww> (<Fri date> – <Thu date>)

## Summary (read this first)
- <3–5 bullets: the most important things this week>

## Team attendance
| Agent | Expected | Ran | Status |
| ----- | -------- | --- | ------ |
| QA tester | 2 | 2 | ✅ |
| Equipment watcher | 1 | 1 | ✅ |
| MTR / Logitech watcher | 1 | 0 | ⚠️ Tue run missing |
| Schematic reviewer | 1 | 1 | ✅ |
| Social media | 1 | 1 | ✅ |

## P1: Fix now
| Finding | Found by | Verified by manager? | Why it matters |
| ------- | -------- | -------------------- | -------------- |

## P2: Next
- ...

## P3: Later / ideas (includes Held for later)
- ...

## Recommendations for next week (max 5)
1. **<Task>**: why, found by <agent>. Builder: frontend | backend.
   > Instruction: "Use avroomie-<frontend|backend>-builder to <task>. Files: <...>. Verify: <...>"

## Social drafts ready for review
- <link to the social media report file>

## Design lead (FYI, reports to Jonathan)
- <link to this week's design report, no ranking>
```

---

## Weekly design report

File: `reports/design/<YYYY>-W<ww>-design.md` in the private repo
`AVRoomie/avroomie-reports`. Structure is defined in
`.claude/agents/avroomie-team/design-lead.md` (Top 3, Quick wins, Bigger ideas).
