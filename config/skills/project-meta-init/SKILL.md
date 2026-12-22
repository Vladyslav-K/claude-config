---
name: project-meta-init
description: Initialize project folder structure for task management and swagger sync. Creates .project-meta/ with all required subfolders.
---

# Project Meta Initialization

Create the folder structure used by `/sort-and-plan`, `/plan-tasks`, `/run-tasks`, the QA skills (`/test-dev`, `/test-independent`, `/test-sanity`) and `/sync-swagger`.

## Structure

```
.project-meta/
├── tasks/                   # Text kanban board
│   ├── todo/                # Tasks fully ready to be executed
│   ├── blocked/             # Tasks with a blocker; the reason is in the `## Blocked` block at the bottom of the task
│   ├── waiting/             # Postponed by the user; no skill reads or touches this folder
│   ├── done/                # Finished tasks, grouped by completion date: done/MM-YYYY/DD-MM-YYYY/
│   ├── qa/                  # Copies of the tasks taken into independent QA (/test-independent); the originals stay in done/, the user clears this folder
│   ├── screenshots/         # Shared design docs and screenshots
│   ├── tasks.md             # Current plan (created by /plan-tasks)
│   └── status.md            # Current plan statuses (created by /plan-tasks)
├── swagger/                 # swagger.json (+ swagger-old.json baseline for diff mode) for /sync-swagger
├── qa/                      # Results of the QA skills (/test-dev, /test-independent, /test-sanity)
│   ├── accounts.md          # Test accounts: the user's base ones + everything the tests create
│   ├── .auth/               # Saved browser sessions per account
│   └── MM-YYYY/             # Month folder
│       └── DD-MM-YYYY-<process>-<slug>/  # One run: report.md, issues.md and findings.md (only when not empty), screens/ (pages), http/ (API)
└── files/                   # Markdown reports
```

A task is either a single `.md` file or a folder with the task description and any related files (screenshots, design docs, notes).

## Execute

```bash
mkdir -p .project-meta/tasks/todo .project-meta/tasks/blocked .project-meta/tasks/waiting .project-meta/tasks/done .project-meta/tasks/qa .project-meta/tasks/screenshots
mkdir -p .project-meta/swagger
mkdir -p .project-meta/files
mkdir -p .project-meta/qa
```

`accounts.md` is not created here — the first run of a QA skill creates it from its template.

After creating, report what was created and remind usage:
- Put new tasks into `tasks/todo/` (a `.md` file or a task folder), shared screenshots into `tasks/screenshots/`, postponed tasks into `tasks/waiting/`
- `/sort-and-plan` — sort `todo/` and `blocked/` (ready / blocked / already done), then plan the ready tasks
- `/plan-tasks` — plan the tasks from `todo/` without sorting
- `/run-tasks` — execute planned tasks one by one, each one with automated tests for its logic; the last task of the plan runs them all and checks the rest on the real page or on the running API; finished tasks move to `done/MM-YYYY/DD-MM-YYYY/`
- `/test-dev` — the developer's own test of finished work, in the browser or with requests to the API, with fixes; `/test-independent` — independent QA of tasks from `done/` against the task text only; `/test-sanity` — a walk through the site without tasks
- `qa/accounts.md` — put the base test accounts there (for example, an admin who can create companies); tests append every account they create
- `/sync-swagger` — put `swagger.json` into `swagger/`; add `swagger-old.json` (the previous, already synced snapshot) to switch the skill into diff mode

## Notes
- Idempotent — safe to run multiple times
- Existing files will NOT be deleted or overwritten
- `.project-meta/` is typically gitignored
