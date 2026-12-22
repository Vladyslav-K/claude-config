---
name: run-tasks
description: "Execute the next available task from .project-meta/tasks/tasks.md without re-asking what the plan already answers, save its testing instructions into the task file, move the finished task to .project-meta/tasks/done/MM-YYYY/DD-MM-YYYY/, then enter testing/fixing mode. Regular tasks are not run in the browser: the last task of the plan (QA) compiles the testing instructions of all done tasks into one qa.md for QA and, unless the plan rules out browser runs, runs it with /test-dev as the plan's single browser pass. Does NOT continue to the next task."
effort: high
---

# Task Execution (Single Task Mode)

## Additional context from user before start task
$ARGUMENTS

## Purpose
Execute **exactly ONE task** from `.project-meta/tasks/tasks.md` — the next available one.
After completing the task — move it to `done/`, STOP, report, and enter **testing & fixing mode**. Do NOT proceed to the next task.

The plan was researched and agreed with the user during `/plan-tasks` (or `/sort-and-plan`), including a dry run of every task. Execute from it directly: no plan approval, no re-asking what `tasks.md` already answers. The plan gives the facts, the decisions and the `Done When` criteria; how to get there is yours to choose. Every unnecessary question costs the user a context switch on every task.

## Task Board

```
.project-meta/tasks/
├── todo/            # Sources of planned tasks
├── blocked/         # Tasks with a blocker (the reason is in the `## Blocked` block at the bottom)
├── waiting/         # The user's postponed tasks — never read or touch
├── done/            # Finished tasks: done/MM-YYYY/DD-MM-YYYY/ (plus the archived plan and its qa.md)
├── screenshots/     # Shared design docs and screenshots
├── tasks.md         # Current plan
└── status.md        # Current plan statuses
```

The last task of every plan is the `QA` task (ID `QA`, Type `qa`). It compiles `qa.md`, runs it in the browser when the plan allows it — the only browser test of the plan — and follows its own flow — see **QA Task** below.

**Browser runs.** The `Browser` line of the tasks.md header decides: `yes` or `no`. A plan without this line follows the project `CLAUDE.md`: browser runs are ruled out there → `no`, otherwise `yes`.

---

## Step 1: Read and Parse

Read status.md in full: status, Blocker column and commit message of every task. A plan can take more than 100 KB, so tasks.md is read in parts:

1. The outline — `grep -nE '^## Task |^- \*\*(Source|Deps|Type):' .project-meta/tasks/tasks.md` gives the line number, source, deps and type of every task.
2. The header — everything above the first `## Task`: goal, `Browser`, shared rules.
3. After Step 2 — the whole entry of the picked task, by its line numbers, and the `Decisions` of the tasks it depends on.

Other entries are opened only when something in them is needed. The `QA` task reads the entries it compiles.

If there is no tasks.md — report that there is no active plan (finished plans are archived in `done/MM-YYYY/DD-MM-YYYY/`) and suggest `/sort-and-plan`; stop.

## Step 2: Find Next Available Task

1. Find all tasks with status `pending` **and an empty Blocker column** (`blocked` tasks and tasks with blocker text are skipped, even if their status says `pending`)
2. Filter out tasks with unmet deps (deps not `done`)
3. Order by ID (lowest first)
4. **Pick the FIRST available task** — this is the only task you will execute
5. The `QA` task is never picked while any other task is `pending`, `research` or `running`. It becomes available when every other task is `done` or `blocked` — blocked tasks do not hold it back.

If no tasks are available → report to user and stop. If the only remaining tasks are `blocked`, list each one with its blocker text so the user knows what to provide.

## Step 3: Execute the Task

Follow the **Task Execution Cycle** (section below). Update status.md as you move through states:

1. Update status.md → `research`
2. **Research** (cycle step 1) → **Check the plan** (cycle step 2)
3. Update status.md → `running`
4. **Implement** (cycle step 3) → **Verify** (cycle step 4)
5. **Write the testing instructions** into the task file (section **Testing Instructions in the Task File** below). They are not run in the browser now — with `Browser: yes` the `QA` task runs them together with the other tasks at the end of the plan
6. **Pass the changes on** to the later tasks of the plan (section **tasks.md Updates** below)
7. Update status.md → `done`, update progress %
8. **Move finished tasks** (section below)

The `QA` task skips this list and follows **QA Task** instead.

For `visual` and `mixed` tasks invoke the `design-work` skill before implementing — it holds the design-to-code rules (measuring, tokens, missing states, breakpoints). Do not restate them here.

If the task turns out to be blocked at any point (missing API, missing design asset, contradiction the user must resolve) → see **Blocked During Execution** below.

## Step 4: Report and Enter Testing Mode (MANDATORY)

**After completing the task, you MUST STOP and provide:**

### Completion Report
1. **Task ID and title** that was completed
2. **What was done** — brief summary of changes (files created/modified, key decisions)
3. **Вирішив сам** — every small decision you made without asking (see "Before Asking the User"), one line each: what you chose and the alternative. Omit when there are none
4. **Files changed** — list all created/modified files with short descriptions
5. **Task board** — where the task source moved (`done/MM-YYYY/DD-MM-YYYY/...`), whether later tasks of the plan got a note about changes, and whether the plan was archived

### Testing Instructions
6. **How to test** — the short form of the `## Testing` block (step 3.5) for a user who knows the app, and the path of the file with the full one. Complete in coverage, brief in form:
   - one line per step: `дія → що має статись`;
   - every part of the task, the first visit with no data, edge cases and refusals, and separately what only the user can check; nothing is replaced with "see the file";
   - obvious things are not explained; a text is quoted only when it has to be compared word for word.

### Status
7. **Progress** — how many tasks are done out of total (done/total)

### Testing Mode Message
With `Browser: yes`:
> 🧪 Задача виконана, у браузері ще не тестувалась — її сценарій прожене QA-задача в кінці плану разом з усіма іншими. Якщо перевіриш вручну і знайдеш зауваження чи баги — пиши, виправлю. Коли буде все ок — запусти `/run-tasks` для наступної задачі.

With `Browser: no`:
> 🧪 Задача виконана, у браузері не тестувалась. Перевір її за інструкцією вище; знайдеш зауваження чи баги — пиши, виправлю. Коли буде все ок — запусти `/run-tasks` для наступної задачі.

### Commit Line (last thing in the message)
The very last element of the report is the task's commit message taken from status.md (the text after the `. \|` separator in the Task cell, without the separator itself), alone in a fenced code block so the user can copy it with one click:

```
feat: add items list page with search and delete
```

The report is written in Ukrainian; the commit message stays in English exactly as in status.md. The report is the final text of the turn — no tool calls after it, otherwise the CLI collapses it.

The `QA` task has its own report — see **QA Task**.

---

## Task Execution Cycle

The research → check → implement → verify cycle for a single task:

### 1. Research
- Read the task's full entry in tasks.md, every section of it. `Decisions` are the user's verbatim answers and notes from finished tasks — treat them as requirements: where they disagree with the rest of the entry, `Decisions` win, and the newest one wins among them
- An entry with `Implementation Steps` and no `Done When`: use the steps as the approach, and take the criteria from `What`, `States and Texts` and the task's `Source`
- Read the task's `Source` in full — the `.md` file, or every file in the task folder
- Read matched design docs (`*__design.md`) **fully**; read screenshots for visual tasks (task folder, `tasks/screenshots/`)
- Read the existing components/services/hooks the plan references — verify they exist and learn their API (props, signatures)
- Read 1-2 reference implementations to match the project's patterns
- Confirm API endpoints exist (swagger / existing code) — **never invent** endpoints, field names, or response shapes

### 2. Check the Plan
Do not present a plan and do not wait for approval — the plan in tasks.md is already approved. Compare it with what research found:
- **Plan matches reality** → go straight to implementation.
- **Discrepancy or gap** (a referenced component/endpoint changed or disappeared, the design shows something the plan does not cover, two requirements contradict each other) → go through "Before Asking the User": the sources first, then your own decision or a question. Collect the questions of this step and ask them together.

### 3. Implement
- Follow THIS project's conventions exactly — file/folder structure, naming, styling approach
- Build what `Done When`, `Approach` and `States and Texts` describe and respect every entry in `Decisions`; choose the steps yourself
- Update the checks listed in `Existing Checks to Update`. A check that is not listed but fails goes by the test rule of the global CLAUDE.md («Межі змін»)
- **Reuse existing components** — don't duplicate; if a variant is missing, extend the existing component, don't create a one-off
- Code cleanliness rules (no raw components/icons, no raw styles, split into components, basic a11y) come from the global CLAUDE.md, section «Чистота коду»
- **Visual / mixed tasks:** follow the `design-work` skill — pixel-perfect transfer, verbatim static text, no substituted icons/assets, token mapping, missing states
- If a question comes up → go through "Before Asking the User" first; ask via AskUserQuestion only what remains, then append the answer verbatim to the task's `Decisions` in tasks.md (see "tasks.md Updates")

### 4. Verify
- Check the result against `Done When` point by point. A point that is not met is finished now or named in the report; a point that only a browser can show goes to the testing instructions
- Run the task completion gate from the global CLAUDE.md («Гейт завершення задачі»): `format`, then `check-errors` with the **full, unmodified output** (no `tail`/`head`, no output-limiting flags), then the security checklist on your own changes
- If `format` / `check-errors` don't exist but can be created → add them; if the project is too specific → use available equivalents (`prettier --write`, `eslint`, `tsc --noEmit`)
- Fix every error caused by this task's changes — the task is not done while they remain
- **Pre-existing errors outside the task's files are not yours to fix:** do not touch them, list them in the report (count + files) and let the user decide

---

## Before Asking the User

**First, look for the answer.** Check in order:
1. The task's entry in tasks.md, `Decisions` first, and the shared rules in the header
2. The task's `Source` (file or folder) and its design material
3. `Decisions` of other tasks in the same plan (`grep` by the subject) — the user may have answered the same question for a sibling task
4. The project itself — an existing precedent for the same pattern, the API/swagger

If the answer is found — follow it and do not ask.

**Then decide whose call it is.**

Decide yourself when it is small and easy to undo:
- a secondary text (hint, toast, label) that is missing or does not fit — written after the neighbouring ones. A text given verbatim in the task source or the design is not yours to change;
- the placement or variant of a secondary element, where the project has something similar;
- an expectation in an existing test that holds data or behaviour this task directly changes.

Record each one in the task's `Decisions` as `(run, DD-MM-YYYY) Вирішив сам: <що>; альтернатива: <що>` and list it in the report under «Вирішив сам», so the user can overrule it in testing mode.

Ask when the answer changes how the feature behaves, the balance or numbers of the plan, the scope or the API contract; when the action cannot be undone; when a test would be weakened, skipped or removed; or when you do not understand how the feature is meant to work. Ask the open questions together in one AskUserQuestion, record the answers in `Decisions`, and mention them in the report so the user sees what the plan missed.

---

## Single Task Mode

1. Execute one task per invocation; the user reviews each result before the next one starts
2. **After the task is done — you are in TESTING & FIXING MODE:**
   - If the user reports issues → fix them immediately
   - If the user asks for changes → implement them
   - Run `format` then `check-errors` after every fix
   - If a fix or a change changes what or how to test — update this task's subsection in the `## Testing` block (the file may already be in `done/`), so it describes the final behaviour
   - If it changes something a later task relies on — pass it on (section **tasks.md Updates**)
   - Do not run `test-dev` — with `Browser: yes` the fix is checked by the `QA` task together with everything else
   - Stay on this task until the user is satisfied
3. The next task starts only when the user runs `/run-tasks` again

---

## Testing Instructions in the Task File

Before the task is set to `done`, the full testing instructions are written into the task's own file; the report carries their short form. They move to `done/` together with the task, and the `QA` task compiles them into one file for QA later and, with `Browser: yes`, runs that file in the browser. These instructions are the only test scenario the task gets, and they are used in another session without this task's context — so they must be complete on their own.

- **Where:** the task's `Source` `.md` file; for a task folder — its main description file; for a task with several `Source` entries — the first one.
- **Block:** `## Testing` at the bottom of the file. If the file has a `## Blocked` block, `## Testing` goes right above it — `## Blocked` always stays last. Nothing else in the file changes.
- **One subsection per task:** `### Task N: <title exactly as in tasks.md>` — the `QA` task finds the instructions by this heading. Tasks that share one `Source` each get their own subsection inside the same `## Testing` block. An existing subsection of this task is replaced; subsections of other tasks stay untouched.
- **Content:** in Ukrainian, every step in full. Write them for someone who does not read the code: every step is an action and the expected result. Cover every role, state and edge case of the task (empty state on the first visit, errors, validation, direct URL), not only the happy path. Every step relies on behaviour you saw in the code — no steps added "because it is logical".

```markdown
## Testing

### Task 3: Список items з пошуком і видаленням
_Оновлено: DD-MM-YYYY_

Передумови: `pnpm dev`, сторінка `/items`, юзер з роллю admin, у базі є хоча б 2 items.

1. **Список**: відкрий `/items`. Очікується: таблиця з 6 колонками, 10 рядків на сторінці.
2. **Пошук**: введи "abc" у поле Search. Очікується: лишаються тільки items, у назві яких є "abc".
3. **Видалення**: натисни Delete у рядку, підтверди в модалці "Delete this item?". Очікується: тост "Item deleted", рядок зник.

Крайні випадки:
- Порожній список (items ще немає) — текст "No items yet", кнопки немає.
- Юзер з роллю viewer — кнопки Delete немає.
```

---

## QA Task

The last task of every plan has ID `QA` and Type `qa` (added by `/plan-tasks`). It compiles the `## Testing` subsections of all `done` tasks of this plan into one `qa.md`, which the user hands to QA, and with `Browser: yes` then runs every scenario of `qa.md` in the browser. This is the only browser test of the plan: regular tasks are not run in the browser, so this pass checks every task's own behaviour and also catches later tasks breaking what earlier ones delivered. It is picked only under the rule from Step 2.5.

### Steps
1. Update status.md → `running`.
2. **Collect the tasks** from status.md: every `done` task except `QA`, and every `blocked` task with its Blocker text.
3. **Find the instructions.** For each `done` task, find its `### Task N: <title>` subsection inside a `## Testing` block: search the day folders `done/MM-YYYY/DD-MM-YYYY/` dated from the plan's `Created` date onward, starting with the month folder of that date (compare the names as dates, not as strings; a board from before the month folders may still hold flat `done/DD-MM-YYYY/` folders — search those too), then `todo/` and `blocked/` (a `Source` shared with a blocked task moves to `blocked/` together with the instructions). Also read the task's entry in tasks.md (What, States and Texts, Decisions) for context.
   - No subsection found (the task was done before this flow existed, or the user moved the file) → compose the steps from the tasks.md entry and the code, and name these tasks in the report.
4. **Collect the prerequisites.** Environment, URLs, roles, accounts and test data come only from the instructions, the project `CLAUDE.md`, README and `.env.example`. Never invent them: if something is missing, write it more generally and name the gap in the report.
5. **Compose the file** by the rules and the template below.
6. **Write** `done/MM-YYYY/DD-MM-YYYY/qa.md` (today, from `currentDate` converted to DD-MM-YYYY), creating the folder with `mkdir -p`. Never overwrite: if `qa.md` already exists — use `qa-2.md`, `qa-3.md`.
7. **Browser pass** — only with `Browser: yes`; with `no` go to item 8. Invoke the `test-dev` skill via the Skill tool. Pass in the arguments:
   - the scenario: the whole `qa.md`;
   - the run slug: `<goal-summary>` (the skill puts it into the run folder `DD-MM-YYYY-dev-test-<goal-summary>`);
   - for every task the file covers: its `Test Setup` from tasks.md (accounts, data, allowed destructive actions), its Type and its design refs (`visual` / `mixed` tasks get the design comparison).

   For every ❌ name the task whose behaviour is broken (the scenario lists its tasks). A clear bug in the code of this plan is fixed by the skill's rules — with `format` / `check-errors` after the fix; if the fix changes the behaviour, update that task's `### Task N` subsection and the matching part of `qa.md`. Every fixed task gets its own commit line in the report (`fix: ...`), because the task it belongs to is already committed. Anything else — the skill asks the user, and the answer goes to the `Decisions` of the broken task.
8. Update status.md → `done`. The `QA` task has no `Source`, so there is nothing to move; the plan is archived to the same `done/MM-YYYY/DD-MM-YYYY/` (Move Finished Tasks, step 2).
9. **Report** (below) and enter testing mode: the user may ask to change the file — edit it and keep the rules below; after a fix, with `Browser: yes`, re-run the affected scenarios with `test-dev` in the same run folder.

No `design-work` and no `## Testing` block for this task. It changes code only when the browser pass fixes something.

### Composition Rules
The file is a single testing pass through everything the plan delivered, not a concatenation of the task subsections:
- **Scenarios by feature or user flow**, not by task order. When several tasks touch the same page or flow, they form one end-to-end scenario, and the shared setup is written once.
- **Duplicates are merged.** If instructions contradict each other (a later task changed the behaviour an earlier one describes), the later task wins — it is the final behaviour; check the code if unclear.
- **Each scenario names the tasks it covers** by their titles, so QA can map a bug to a task.
- **Written for QA, who does not read the code:** no file paths, component names or code identifiers in the steps. UI texts, URL paths and role names stay exactly as in the app. Dev-only commands (`pnpm dev`, local ports) go into `Передумови` once, not into the steps.
- **Nothing invented:** every step traces back to a `## Testing` subsection, a tasks.md entry or the code.
- **Out of scope is explicit:** blocked tasks with their reason, and parts deliberately dropped in `Decisions` (e.g. "кнопку Export прибрали"), go to `Не входить у тестування`, so QA does not report them as bugs.
- Ukrainian; omit empty sections.

### qa.md Template

```markdown
# QA: <Goal з tasks.md>
_Дата: DD-MM-YYYY_

## Що увійшло
- <назва задачі>
- <назва задачі>

## Передумови
- Середовище: ...
- Ролі й акаунти: ...
- Дані: ...

## Сценарії

### 1. <Назва фічі або флоу>
Задачі: <назва задачі>, <назва задачі>

1. **Крок**: що зробити. Очікується: що має побачити тестувальник.
2. **Крок**: ...

Крайні випадки:
- ...

### 2. <Назва фічі або флоу>
...

## Не входить у тестування
- <назва задачі> — заблокована: <причина з колонки Blocker>
- <що свідомо не зроблено> — рішення: "<цитата з Decisions>"
```

### QA Report
Ukrainian, the final text of the turn:
1. First, what needs attention: ❌ of the browser pass that wait for the user's decision, or the fact that the pass did not run (then no task of the plan was tested in the browser — say so plainly); tasks without a `## Testing` subsection (their steps come from the plan and the code — check them first), gaps in the prerequisites, blocked tasks left out.
2. The output block of `test-dev` as is, plus the broken task for every ❌. With `Browser: no` — one line instead: the browser pass is off for this plan, so no task of it was tested in the browser.
3. The path to `qa.md` and how many tasks and scenarios it covers.
4. Task board — where the plan was archived, and which entries are still in `todo/`: they are planned next with `/plan-tasks` or `/sort-and-plan`.
5. Progress (done/total).
6. The message (with `Browser: no` — without «і прогнаний у браузері»):

> 🧪 QA-файл готовий і прогнаний у браузері. Якщо треба щось змінити в інструкції — пиши, виправлю. План завершено.

Commit lines only if the browser pass fixed code — then the `fix: ...` messages, one per fixed task, each alone in its own fenced code block, are the last elements of the report.

---

## Move Finished Tasks

Right after setting the status to `done`:

1. **Task source → `done/MM-YYYY/DD-MM-YYYY/`** (today's date from `currentDate`, converted to DD-MM-YYYY; the month folder `MM-YYYY` is the month of that date: `2026-09-25` → `09-2026/25-09-2026`). Move every path from the task's `Source` (file or whole task folder) from `todo/` to `done/MM-YYYY/DD-MM-YYYY/`, creating the folder with `mkdir -p`. If other tasks in the plan share the same `Source` and are not `done` yet — leave it in `todo/`; it moves together with the last of them. Shared `tasks/screenshots/` never moves.
2. **Plan archive.** When no task in status.md is left as `pending`, `research` or `running` (every task is `done` or `blocked`), move `tasks.md` and `status.md` to the same `done/MM-YYYY/DD-MM-YYYY/`. Blocked tasks lose nothing: their sources already live in `blocked/` with the reason, and `/sort-and-plan` picks them up later.
3. **Never overwrite.** Move with `mv -n` and check the result. If the target name is already taken — add a numeric suffix (`tasks-2.md`, `status-2.md`, `items-list-2.md`). If a `Source` path does not exist (the user moved it) — skip it and say so in the report.

In testing mode after the archive, `tasks.md Updates` go to the archived copy in `done/MM-YYYY/DD-MM-YYYY/`.

---

## status.md Updates

1. Find row by task ID → replace status
2. Update "Updated:" date (DD-MM-YYYY only, no time — use `currentDate` from session context, converted: `2026-09-25` → `25-09-2026`)
3. Recalculate progress: `done_count/total (percentage%)`

**Status values:** `pending` → `research` → `running` → `done` / `blocked`

---

## tasks.md Updates

tasks.md is read-only after planning except for the `### Decisions` sections: of the task you are executing, and of the later tasks its result affects.

**This task.** Every answer the user gives during this task — while implementing or in testing mode — is appended there verbatim, one bullet per answer, and so is every small decision you made yourself:

```markdown
### Decisions
- (planning, DD-MM-YYYY) Q: ... A: "..."
- (run, DD-MM-YYYY) Q: Порожній стан таблиці — текст? A: "Nothing here yet, як на сторінці users"
- (run, DD-MM-YYYY) Вирішив сам: кнопка «Add» замість «Add new item», довша не вміщалась на 390 px; альтернатива: іконка без тексту
- (testing, DD-MM-YYYY) A: "кнопку Export прибрати, бекенд не готовий"
```

**Later tasks.** The plan was written before this task existed in code. When the final result differs from what a later task's entry says or relies on — a renamed file or function, another text, number, data shape or behaviour — add a note to the `Decisions` of that task:

```markdown
- (from task 2, DD-MM-YYYY) Видалення тепер через `useConfirm`, а не `DeleteModal`: у цій задачі бери `useConfirm`
```

Find the affected entries with `grep` over tasks.md by the names, texts and numbers that changed, and look only at tasks that are not `done`. Do this before the task is set to `done`, and again after every change in testing mode. A change that makes a later task pointless or contradicts the user's decision in it is a question to the user, not a note.

If the section does not exist for a task — add it as the last section of the task's entry. Nothing else in tasks.md is edited.

---

## Blocked During Execution

When the task cannot be finished without something only the user can provide (an endpoint, an asset, a decision that changes the scope):

1. Ask the user via AskUserQuestion first — most blockers are resolved in one answer, and the answer goes to `Decisions`.
2. If the user cannot resolve it now:
   - set the task's status in status.md to `blocked` and write a short reason into the `Blocker` column;
   - move the task's `Source` from `todo/` to `blocked/` with `mv -n` (if other not-done tasks share the same `Source`, leave it in `todo/` and say so in the report);
   - append the `## Blocked` block to the bottom of the task's `.md` file (for a task folder — its main description file), replacing an existing `## Blocked` block if there is one. Nothing above the block changes:

```markdown
## Blocked
_Оновлено: DD-MM-YYYY_
- Причина: що саме відсутнє або незрозуміле, конкретно
- Перевірено: де шукав (swagger, файли коду, дизайн)
- Вже зроблено: які файли реалізовані до блокера
- Для розблокування: що має зʼявитись або що має вирішити юзер
```

3. Stop the task. Report: what was already implemented (files), what exactly is missing, what the user must do to unblock. Do not pick another task — the user decides whether to run `/run-tasks` for the next one.
4. When the missing piece appears, `/sort-and-plan` moves the task back to `todo/` and plans it again.

---

## Rules

1. **ONE task per invocation** — complete it, move it to `done/`, report, enter testing mode, DONE
2. **Follow the Task Execution Cycle** (section above) for research/check/implement/verify; the `QA` task follows **QA Task** instead
3. **Testing instructions go into the task file** before the task is `done` — the report alone is not enough; the `QA` task relies on them
4. **At most one browser test per plan** — regular tasks are not run with `test-dev`; with `Browser: yes` the `QA` task runs the whole `qa.md` once, covering every done task; a pass that failed to run is named in the report, never hidden
5. **No plan approval** — the plan in tasks.md is already approved; stop only for a real discrepancy or gap (cycle step 2)
6. **Go through "Before Asking the User"** before every question; a decision you made yourself is always visible in the report
7. **Update status.md after EACH state change**
8. **tasks.md is read-only** except for appending to `Decisions` of the current task and of the later tasks its result affects (see "tasks.md Updates")
9. **NEVER skip the report step** — even for simple tasks; the report ends with the commit line (the `QA` task has them only if its browser pass fixed code)
10. **Testing mode after completion** — user feedback → fix → re-verify; scope changes requested in testing mode go to `Decisions`
11. **Never pick a `blocked` task or a task with blocker text** — only the user (or `/sort-and-plan`) unblocks tasks
12. **Never read or touch `waiting/`**; never delete or overwrite task files — only move them with `mv -n`; the only edits inside a task file are its `## Testing` and `## Blocked` blocks
