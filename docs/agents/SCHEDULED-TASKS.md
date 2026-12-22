# AVRoomie Scheduled Tasks

Copy each block into Claude Code with `/schedule`, or create it at
claude.ai/code/routines. Each block is the full task prompt: every run starts a fresh
session that knows nothing else.

**Settings for every task**
- Repository: `AVRoomie/avroomie`
- Connectors: remove all except Gmail (only on the manager and design lead tasks,
  if you want email drafts)
- Time zone: America/New_York
- After creating: press **Run now** once and check the run.

---

## 1. QA tester: Tuesday and Thursday, 7:31 PM

```
/schedule every Tuesday and Thursday at 7:31 PM America/New_York:
Use the avroomie-qa-tester agent to run this run's checks on the AVRoomie repo.
Follow its instructions exactly. Report only: do not change app code and do not push
to main. Fetch the agent-reports branch (create it from main if missing), write the
report to reports/daily/avroomie-qa-tester/<today>.md, commit, and push to the agent-reports branch, not to a claude/ branch.
If the push is rejected because the branch moved, pull with rebase and push again.
```

## 2. Equipment watcher: Tuesday, 7:53 PM

```
/schedule every Tuesday at 7:53 PM America/New_York:
Use the avroomie-equipment-watcher agent to check the next 4 catalog devices in its rotation against the
manufacturers' current published data. Report only: do not change catalog data or
push to main. Fetch the agent-reports branch, compare against
reports/state/equipment-baseline.md, write the report to
reports/daily/avroomie-equipment-watcher/<today>.md, update the baseline, commit, and push to the agent-reports branch, not to a claude/ branch.
If the push is rejected because the branch moved, pull with rebase and push again.
```

## 3. MTR / Logitech watcher: Tuesday, 8:17 PM

```
/schedule every Tuesday at 8:17 PM America/New_York:
Use the avroomie-mtr-logitech-watcher agent to check for Microsoft Teams Rooms and
Logitech updates since the last baseline. Report only. Fetch the agent-reports branch,
compare against reports/state/mtr-logitech-baseline.md, write the report to
reports/daily/avroomie-mtr-logitech-watcher/<today>.md, update the baseline, commit, and push to the agent-reports branch, not to a claude/ branch.
If the push is rejected because the branch moved, pull with rebase and push again.
```

## 4. Schematic reviewer: Tuesday, 8:39 PM

```
/schedule every Tuesday at 8:39 PM America/New_York:
Use the avroomie-schematic-reviewer agent to review the AVRoomie drawing set for the
next cells of its tier × bar coverage matrix. Report only: do not change drawing code
or push to main. Fetch the agent-reports branch, write the report to
reports/daily/avroomie-schematic-reviewer/<today>.md, commit, and push to the agent-reports branch, not to a claude/ branch.
If the push is rejected because the branch moved, pull with rebase and push again.
```

## 5. Design lead: Thursday, 7:53 PM

```
/schedule every Thursday at 7:53 PM America/New_York:
Use the avroomie-design-lead agent to do this week's design review of the AVRoomie
site. Recommend only: do not change code or push to main. Fetch the agent-reports
branch, write the report to reports/design/<year>-W<week>-design.md, commit, and push to the agent-reports branch, not to a claude/ branch.
If the push is rejected because the branch moved, pull with rebase and push again. If a Gmail connector is available, create a draft (do not send) to Jonathan
with the summary.
```

## 6. Social media: Thursday, 8:17 PM

```
/schedule every Thursday at 8:17 PM America/New_York:
Use the avroomie-social-media agent to draft LinkedIn and Instagram posts from what
changed in AVRoomie since its last report. Drafts only: never post, schedule or send
anything. Fetch the agent-reports branch, write the drafts to
reports/daily/avroomie-social-media/<today>.md, commit, and push to the agent-reports branch, not to a claude/ branch.
If the push is rejected because the branch moved, pull with rebase and push again.
```

## 7. Manager weekly report: Thursday, 8:43 PM

```
/schedule every Thursday at 8:43 PM America/New_York:
Use the avroomie-manager agent to write this week's AVRoomie weekly report. Read all
reports from the last 7 days (Friday to Thursday) on the agent-reports branch, check
attendance against docs/agents/README.md, verify the top findings, rank them P1/P2/P3
and give at most 5 recommendations, each naming the front-end or back-end builder.
If tonight's QA, design or social report is not on the branch yet, wait 10 minutes and
fetch again once; if it is still missing, mark it "still running" rather than "missed".
Report only: do not change app code or push to main. Write
reports/weekly/<year>-W<week>-manager.md, commit, and push to the agent-reports branch, not to a claude/ branch.
If the push is rejected because the branch moved, pull with rebase and push again. If a Gmail connector is available, create a draft (do not send) to Jonathan
with the summary.
```

---

## Not scheduled: the builders

`avroomie-frontend-builder` and `avroomie-backend-builder` have **no scheduled task**
on purpose. Run them yourself in Claude Code after you review the reports, for example:

```
Use avroomie-backend-builder to build P1 #1 from reports/weekly/2027-W01-manager.md
```

---

## Managing tasks

- `/schedule list`: see all tasks
- `/schedule update`: change a schedule or prompt
- `/schedule run`: run one now
- Pause a task from its page at claude.ai/code/routines (Status → Paused)
