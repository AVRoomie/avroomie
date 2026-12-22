# AVRoomie Agent Team

How the AVRoomie agents are organized, when they run, where their reports go, and how
to set them up in Claude Code.

## 1. Org chart

```
                     ┌────────────────────────────────┐
                     │    CEO: Jonathan Romero        │
                     │  reviews reports, approves,    │
                     │  merges every PR               │
                     └──┬──────────────┬───────────┬──┘
     Thu weekly report  │              │           │  design report (2×/month)
                        │              │           │
         ┌──────────────▼──────┐       │     ┌─────▼──────────────────┐
         │  avroomie-manager   │       │     │  avroomie-design-lead  │
         └─────────┬───────────┘       │     └────────────────────────┘
                   │                   │ approved items only (on demand)
   ┌──────────┬────┴─────┬──────────┬──┴────────┐   ┌──────────────────────────┐
   ▼          ▼          ▼          ▼           ▼   │ avroomie-frontend-builder│
equipment- qa-tester schematic- social-   mtr-     │ avroomie-backend-builder │
watcher              reviewer   media     logitech │  → branch → PR → you merge│
                                          -watcher └──────────────────────────┘
```

| Agent (`name`) | File | Reports to | Model | Runs |
| :- | :- | :- | :- | :- |
| `avroomie-manager` | `manager.md` | Jonathan | opus | Scheduled |
| `avroomie-equipment-watcher` | `equipment-watcher.md` | Manager | sonnet | Scheduled |
| `avroomie-qa-tester` | `qa-tester.md` | Manager | haiku | Scheduled |
| `avroomie-schematic-reviewer` | `schematic-reviewer.md` | Manager | opus | Scheduled |
| `avroomie-social-media` | `social-media.md` | Manager | sonnet | Scheduled |
| `avroomie-mtr-logitech-watcher` | `mtr-logitech-watcher.md` | Manager | sonnet | Scheduled |
| `avroomie-design-lead` | `design-lead.md` | Jonathan | sonnet | Scheduled |
| `avroomie-frontend-builder` | `frontend-builder.md` | Jonathan | your session's | On demand |
| `avroomie-backend-builder` | `backend-builder.md` | Jonathan | your session's | On demand |

All agent files live in `.claude/agents/avroomie-team/`. Claude Code reads subfolders of
`.claude/agents/`, so the folder keeps the team together without extra setup.

## 2. Two pieces: the agent and the schedule

Think of it like a room system: the **agent file** is the device config (what it does),
and the **scheduled task** is the control system's timer that powers it on.

- **Agent file** (`.claude/agents/...md`): who the agent is, its tools and its rules.
  An agent file alone never runs by itself. It runs when a session calls it.
- **Scheduled task** (Claude Code cloud scheduled task, created with `/schedule`):
  starts a fresh session on a timer, clones the repo, and tells it which agent to use.
  It runs in the cloud, so your Mac can be closed.

## 3. Weekly rhythm: Tuesday and Thursday only (Eastern time)

| Day | Time | Agent |
| :- | :- | :- |
| **Tuesday** | 7:31 PM | QA tester |
| | 7:53 PM | Equipment watcher (next 4 devices) |
| | 8:17 PM | MTR / Logitech watcher |
| | 8:39 PM | Schematic reviewer |
| **Thursday** | 7:31 PM | QA tester |
| | 7:53 PM | Design lead (report to Jonathan) |
| | 8:17 PM | Social media |
| | **8:43 PM** | **Manager: weekly report (covers Fri–Thu)** |
| Any day | when you ask | Front-end / back-end builders |

8 scheduled runs a week on 2 days. The other 5 days are fully yours.

Why this works:
- **Thursday night (around 9 PM)** you get the weekly report and the design report together.
  Review them on Friday or the weekend, then run the builders on your own time.
- **QA gaps are covered by CI.** Between Thursday and Tuesday, every PR still runs the
  `check` job (tests, lint, build) before you can merge, so a broken change can't reach
  `main` unnoticed. The QA agent adds the live-site and 3D checks on top.
- **Staggered start times** (about 20–25 minutes apart, all between 7:30 and 9:00 PM)
  keep two agents from pushing to `avroomie-reports` at the same moment. The manager
  goes last on Thursday so the other reports are in first.
- **Heads-up:** runs share the same usage as your own sessions. If you code on Tuesday
  or Thursday evenings, the agents use part of that evening's usage too.


## 3a. Usage budget: how it works and how to protect your own work

**The key fact:** scheduled tasks use the **same subscription usage** as your normal
Claude and Claude Code sessions. There is no separate "agent wallet", and no setting
that gives each agent a fixed amount. So the budget is controlled by **how often** the
agents run and **how much each run is allowed to do**.

The controls built into this team:

| Control | Where | What it does |
| :- | :- | :- |
| Fewer runs | Schedule above | 8 runs/week on Tue and Thu only, instead of 16 every day |
| Lighter models | `model:` in each file | Haiku for QA, Opus for the manager and schematic reviewer, Sonnet for the rest |
| Thinking depth | `effort:` | `low` for routine watchers, `medium` for reviews |
| Hard stop | `maxTurns:` | A run stops after N steps and reports what it has, so a stuck run can't keep spending |
| Rotation | Equipment, schematic agents | Check part of the catalog / matrix per run instead of everything |
| Two days only | Schedule times | Mon, Wed, Fri, Sat and Sun have no agent runs, so your usage those days is all yours |
| Builders on demand | Builders | The expensive coding work only happens when you ask |

**Your safety rules**
1. **Leave usage credits (overage) OFF** at claude.ai/settings/usage. With it off, if
   the limit is reached, runs are rejected until the window resets: no surprise charges.
2. **Week 1–2: watch.** Check claude.ai/settings/usage after a few runs. If the agents
   take too much, pause the lowest-value tasks first (social, MTR), then QA.
3. **Busy week on another project?** Pause tasks at claude.ai/code/routines
   (Status → Paused). Unpause when you're done. Nothing breaks: the manager will just
   report them as "not run".
4. **Builders:** keep each request to 1–3 items. Big batches use the most usage.

## 3b. Review → approve → build → merge

```
Thu   Manager writes weekly report ─┐
Thu   Design lead writes report ────┤
                                    ▼
You   Read reports on GitHub (private repo avroomie-reports)
      Pick items ── "approve P1 #1, Rec 3, Design Top3 #2"
                                    ▼
You   In Claude Code:
      "Use avroomie-backend-builder to build P1 #1 and Rec 3 from
       reports/weekly/2027-W01-manager.md"
      "Use avroomie-frontend-builder to build Top 3 #2 from
       reports/design/2027-W01-design.md"
                                    ▼
Builder  restates plan → you OK → branch → code + tests → push branch → PR
                                    ▼
You   Review PR, CI `check` green → Squash and merge → site deploys
```

The builders **push branches and open PRs; they never push to `main` or merge.** That
keeps your "Protect main" ruleset and your final say on every change.

## 4. Where reports go

Reports go to a separate **private** repo, **`AVRoomie/avroomie-reports`**, on its `main` branch.
They never go in the public `avroomie` repo: not in files, issues, PRs or commit messages.
That keeps findings and recommendations private, and avoids a pull request for every report.

```
AVRoomie/avroomie (public)             AVRoomie/avroomie-reports (private)
app code, agent files, docs            reports only
        │                                      ▲        │
        │ read and check                       │ push   │ read approved items
        ▼                                      │ (main) ▼
   reporting agents ───────────────────────────┘     builders ──► PR on avroomie
```

```
avroomie-reports (main)
└── reports/
    ├── daily/
    │   ├── avroomie-qa-tester/2027-01-04.md
    │   ├── avroomie-equipment-watcher/2027-01-04.md
    │   └── ...
    ├── weekly/2027-W01-manager.md      ← your weekly report
    ├── design/2027-W01-design.md       ← design lead's report to you
    └── state/                          ← baselines (equipment, MTR/Logitech)
```

Read them at https://github.com/AVRoomie/avroomie-reports/tree/main/reports (sign in to
GitHub first; the repo is private).

**Weekly review:** ask Claude in the Clint project to review this week's reports; it writes a
Project doc and we approve items for the builders.

Each run's full session is also in the task's **History** list at
claude.ai/code/routines.

## 5. Ground rules for every agent

1. **Reporters report only.** The seven reporting agents never edit app code, catalog
   data, drawings or `main`. Only the two builders change code, only for items you
   approved, and only through a branch and a PR that you merge.
2. **Sources.** Every device fact needs a manufacturer source URL. No source, no finding.
3. **Held for later stays held.** New devices, AV standards integration,
   company-standards mode, commissioning checklist, lifecycle view: reported as ideas
   only.
4. **Never post or send.** Social media drafts only. Emails are drafts only.
5. **Reports stay private.** Report content, findings and recommendations never go in the
   public `avroomie` repo, its issues, PRs or commit messages.
6. **"No changes" is still a report**, so the manager can tell a quiet week from a
   broken task.

## 6. Setup, step by step

**Stage 1: Add the files (Claude Code, local)**

1. Copy `.claude/agents/avroomie-team/` and `docs/agents/` into the repo on a new branch
   (full VS Code walkthrough: `docs/agents/SETUP-VSCODE.md`).
2. Open a PR, merge it (Squash and merge). Agent files take effect without a restart.
3. Checkpoint: in Claude Code, type `/agents`. You should see all nine
   `avroomie-*` agents.

**Stage 2: Get the private reports repo**

Clone it next to the `avroomie` folder, not inside it:

```bash
cd ~/Projects
gh repo clone AVRoomie/avroomie-reports
gh repo view AVRoomie/avroomie-reports --json visibility
```

Checkpoint: the last command shows `PRIVATE`, and the clone has a `reports/` folder.

**Stage 3: Test each agent by hand once**

In Claude Code, run one agent at a time, for example:
`Use the avroomie-qa-tester agent to run today's checks and write its report.`
Read the report. Fix the agent file if it misunderstood something. Do the manager last.

**Stage 4: Schedule them**

Use the prompts in `docs/agents/SCHEDULED-TASKS.md` with `/schedule` in Claude Code
(or the **New** button at claude.ai/code/routines). After creating each task, press
**Run now** once and watch the run for permission prompts or blocked websites.

**Common mistakes**

- The cloud run cannot reach a manufacturer site → edit the task's cloud environment
  network access (add the domains, or set it to Full).
- A report never appears → the task pushed to a `claude/...` branch instead. The task
  prompt must say "push to the main branch of avroomie-reports".
- The run cannot find `avroomie-reports` → add it as the task's second repository, and check
  that your GitHub connection can access the private repo.
- The manager says an agent is missing → check that task's History for a usage-limit
  or permission stop.
