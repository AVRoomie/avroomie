# Set up the AVRoomie Agent Team in VS Code

Goal: get the 9 agent files and the team docs into the AVRoomie repo, merged to `main`,
clone the private `avroomie-reports` repo, test one agent, then schedule them.

```
LaCie/.../AV Roomie/avroomie-agents ──copy──► ~/Projects/avroomie (branch add-agent-team)
(your stored originals)                       (the repo git tracks)
                                          │ commit + push
                                          ▼
                                    GitHub PR ── CI check ── you merge ──► main
                                                                           │
                                  cloud scheduled tasks clone main ◄───────┘
                                  and push reports to the private avroomie-reports repo
```

---

## Stage 0: Before you start

- VS Code is installed, and `~/Projects/avroomie` opens in it.
- Optional but recommended: the **Claude Code** extension for VS Code.
- `gh` is logged in (`gh auth status` shows yonty00).

---

## Stage 1: Unzip onto the LaCie drive

The originals are kept on the LaCie external drive. Archive Utility (double-clicking
the zip) can fail there with **error 513**, so unzip from the terminal instead.

```bash
cd ~/Downloads
unzip -t avroomie-agents.zip
unzip -o avroomie-agents.zip -d "/Volumes/LaCie/Project Claude Code/AV Roomie"
rm ~/Downloads/avroomie-agents.zip
```

- `unzip -t` tests the zip without extracting. It should end with
  "No errors detected".
- `-d` extracts into the folder you name. The quotes are needed because the path has
  spaces.
- `rm` removes the zip from Downloads once it's on LaCie.

If you get "Operation not permitted": **System Settings → Privacy & Security → Files and
Folders → Visual Studio Code (or Terminal) → Removable Volumes ON**, quit with Cmd + Q,
reopen and try again.

✅ Checkpoint:

```bash
ls "/Volumes/LaCie/Project Claude Code/AV Roomie/avroomie-agents/.claude/agents/avroomie-team"
```

shows 9 agent files.

> The LaCie drive must be plugged in for Stage 4. After that, the repo has its own copy
> and the drive is only your archive.

---

## Stage 2: Open the repo and get the latest `main`

1. VS Code → **File → Open Folder…** → `~/Projects/avroomie` → Open.
2. Open the terminal: **Terminal → New Terminal** (or Ctrl + `).
3. Run (`cd` moves you into the repo, which lives on your Mac, not on LaCie):

```bash
cd ~/Projects/avroomie
git switch main
git pull
git status
```

✅ Checkpoint: `git status` says *"Your branch is up to date with 'origin/main'"* and
*"nothing to commit, working tree clean"*.
⚠️ If it lists changed files, stop and commit or stash them first, so they don't get
mixed into this PR.

---

## Stage 3: Create a branch

`main` is protected, so all work goes on a branch.

**Click way:** click `main` at the bottom-left of VS Code → **Create new branch…** →
type `add-agent-team` → Enter.

**Terminal way:**

```bash
git switch -c add-agent-team
```

✅ Checkpoint: the bottom-left now shows `add-agent-team`.

---

## Stage 4: Copy the files in

The terminal is the safest way: dragging in Finder can ask to *replace* the existing
`docs` folder, which would delete your other docs.

```bash
SRC="/Volumes/LaCie/Project Claude Code/AV Roomie/avroomie-agents"
mkdir -p .claude/agents docs/agents
cp -R "$SRC/.claude/agents/avroomie-team" .claude/agents/
cp "$SRC/docs/agents/"*.md docs/agents/
```

What each line does:
- `SRC=...` saves the long LaCie path in a short name. Keep the quotes: the path has
  spaces.
- `mkdir -p` creates the folders if they're missing, and does nothing if they exist.
- `cp -R` copies the whole `avroomie-team` folder (R = recursive, everything inside).
- `cp ... *.md` copies only the team docs into `docs/agents/`, leaving other docs alone.

✅ Checkpoint:

```bash
ls .claude/agents/avroomie-team
ls docs/agents
```

You should see **9** agent files (backend-builder, design-lead, equipment-watcher,
frontend-builder, manager, mtr-logitech-watcher, qa-tester, schematic-reviewer,
social-media) and **4** docs (README, REPORT-TEMPLATE, SCHEDULED-TASKS, SETUP-VSCODE).

---

## Stage 5: Make sure git will track them

Some repos ignore the `.claude` folder. Check:

```bash
git check-ignore -v .claude/agents/avroomie-team/manager.md
```

- **No output** = good, git will track it.
- **A line of output** = a `.gitignore` rule is hiding it. The line names the file and
  rule. Ask Claude Code to change the rule so `.claude/agents/` is tracked while
  `.claude/settings.local.json` stays ignored (that file is personal and should never
  be committed).

---

## Stage 6: Check that Claude Code sees the agents

**With the extension:** open the Claude Code panel in VS Code.
**Without it:** in the VS Code terminal, run `claude`.

Then type:

```
/agents
```

✅ Checkpoint: all nine `avroomie-*` agents are listed. Agent files take effect without
a restart. If one is missing, its frontmatter (the part between the `---` lines) has a
typo.

---

## Stage 7: Commit and push

**Click way:**
1. Click the **Source Control** icon on the left (the branch symbol).
2. Hover **Changes** → click **+** (Stage All Changes).
3. Message: `Add AVRoomie agent team (9 agents + docs)`
4. Click **Commit**, then **Publish Branch**.

**Terminal way:**

```bash
git add .claude/agents/avroomie-team docs/agents
git commit -m "Add AVRoomie agent team (9 agents + docs)"
git push -u origin add-agent-team
```

---

## Stage 8: Pull request and merge

```bash
gh pr create --fill
```

(Or click **Compare & pull request** on GitHub.)

1. Wait for the **`check`** job to turn green.
2. **Squash and merge** → **Confirm squash and merge** → **Delete branch**.

---

## Stage 9: Back to `main` in VS Code

```bash
git switch main
git pull
git branch -D add-agent-team
```

`-D` (capital) is needed because a squash merge makes git think the branch wasn't
merged. It's safe once GitHub shows the PR as merged.

✅ Checkpoint: `ls .claude/agents/avroomie-team` on `main` shows the 9 files.

---

## Stage 10: Clone the private reports repo

Reports go to the private repo `AVRoomie/avroomie-reports`, never to this public repo. Clone
it next to the `avroomie` folder, not inside it:

```bash
cd ~/Projects
gh repo clone AVRoomie/avroomie-reports
gh repo view AVRoomie/avroomie-reports --json visibility
cd avroomie
```

✅ Checkpoint: the visibility line shows `PRIVATE`, and `ls ../avroomie-reports/reports`
shows `daily`, `design`, `state` and `weekly`.

---

## Stage 11: Test one agent by hand

In the Claude Code panel (or `claude` in the terminal):

```
Use the avroomie-qa-tester agent to run its checks and write its report.
```

- It writes the report in the `avroomie-reports` clone and pushes it to that repo's `main`.
  `git status` in `avroomie` should still be clean.
- Read the report at https://github.com/AVRoomie/avroomie-reports → `reports/daily/`.
- Test the others one at a time the same way. Do the manager last.

This uses your normal usage, so test one or two a night, not all at once.

---

## Stage 12: Schedule them

In the VS Code terminal, run `claude`, then paste each `/schedule` block from
`docs/agents/SCHEDULED-TASKS.md`, one at a time. Or create them at
claude.ai/code/routines.

After each one:
1. Press **Run now** once at claude.ai/code/routines.
2. Open the run and check for permission stops or blocked websites.

Before scheduling, confirm that **usage credits (overage) are OFF** at
claude.ai/settings/usage.

---

## Common mistakes

| Symptom | Cause | Fix |
| :- | :- | :- |
| `/agents` shows none | Files landed in `.claude/avroomie-team` instead of `.claude/agents/avroomie-team` | Move the folder; check the path with `ls` |
| Other docs disappeared | Finder "Replace" on `docs` | `git restore docs` before committing |
| `cp: ... No such file or directory` | LaCie not plugged in, or drive name differs | `ls /Volumes` and fix the `SRC` path |
| Error 513 when unzipping | Archive Utility blocked on the external drive | Unzip with Terminal (Stage 1) |
| Push rejected on `main` | Forgot the branch | `git switch -c add-agent-team`, commit there |
| Report not in `avroomie-reports` | Agent pushed to a `claude/...` branch, or the task is missing the second repository | Make sure the prompt says "push to the main branch of avroomie-reports" and the task lists both repositories |
| `settings.local.json` in the commit | Staged everything with `.claude` | Unstage it; it's personal |
