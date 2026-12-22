---
name: run-tasks
description: "Execute the next available task from .project-meta/tasks/tasks.md without re-asking what the plan already answers, for frontend, backend (NestJS) and fullstack tasks, cover its logic with automated tests (unit, e2e on mocked API responses, api on a real test database), save its testing instructions into the task file, move the finished task to .project-meta/tasks/done/MM-YYYY/DD-MM-YYYY/, then enter testing/fixing mode. The last task of the plan (QA) compiles the testing instructions of all done tasks into one qa.md for QA, runs the whole test set and, unless the plan rules out browser runs, goes through /test-dev once: it reviews the e2e screenshots and opens the real page, or sends requests to the running API, only for what the tests do not show. Does NOT continue to the next task."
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

The last task of every plan is the `QA` task (ID `QA`, Type `qa`). It compiles `qa.md`, runs the whole test set, reviews the e2e screenshots and checks on the real page what the tests do not show. It follows its own flow — see **QA Task** below.

**Browser runs.** The `Browser` line of the tasks.md header decides: `yes` or `no`. A plan without this line follows the project `CLAUDE.md`: browser runs are ruled out there → `no`, otherwise `yes`.

**API checks.** The `Api` line of the header, `yes` or `no`, says whether the `QA` task sends real requests to the running API. Only a plan with `backend` or `fullstack` tasks has it; no line → `no`.

**Tests.** The `Tests` line of the header names the kinds of tests the plan writes: `none`, or a list of `unit`, `e2e` (pages in a browser) and `api` (endpoints on a real test database; NestJS runs them with `test:e2e`). With `Browser: no` there is never `e2e`; `api` does not depend on it. A plan without this line (written before tests became part of the flow): follow Step 2 of the `write-tests` skill — what the project has and allows; missing tooling is one question to the user, asked in the first task that needs a test.

---

## Step 1: Read and Parse

Read status.md in full: status, Blocker column and commit message of every task. A plan can take more than 100 KB, so tasks.md is read in parts:

1. The outline — `grep -nE '^## Task |^- \*\*(Source|Deps|Type):' .project-meta/tasks/tasks.md` gives the line number, source, deps and type of every task.
2. The header — everything above the first `## Task`: goal, `Browser`, `Api`, `Tests`, shared rules.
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
4. **Implement** (cycle step 3) → **Write the tests** (cycle step 4) → **Verify** (cycle step 5)
5. **Write the testing instructions** into the task file (section **Testing Instructions in the Task File** below), with the tests that cover them and the list for the real page. The real page is not opened now — the `QA` task does it once for all tasks at the end of the plan
6. **Pass the changes on** to the later tasks of the plan (section **tasks.md Updates** below)
7. Update status.md → `done`, update progress %
8. **Move finished tasks** (section below)

The `QA` task skips this list and follows **QA Task** instead. The tooling task («Налаштувати тести», `Source: none`) follows «Set Up the Tooling» of the `write-tests` skill in place of items 4 and 5: it has no task file, so there are no testing instructions to write and nothing to move.

For `visual` and `mixed` tasks invoke the `design-work` skill before implementing — it holds the design-to-code rules (measuring, tokens, missing states, breakpoints). Do not restate them here.

For `backend` and `fullstack` tasks invoke the `backend-work` skill before implementing — it holds the rules of server code (layers, contract, access, database and migrations, side effects). A `fullstack` task with a design needs both skills and starts with the backend part: the page is written against an endpoint that already exists.

If the task turns out to be blocked at any point (missing API, missing design asset, contradiction the user must resolve) → see **Blocked During Execution** below.

## Step 4: Report and Enter Testing Mode (MANDATORY)

**After completing the task, you MUST STOP and provide:**

### Completion Report
1. **Task ID and title** that was completed
2. **What was done** — brief summary of changes (files created/modified, key decisions)
3. **Вирішив сам** — every small decision you made without asking (see "Before Asking the User"), one line each: what you chose and the alternative. Omit when there are none
4. **Files changed** — list all created/modified files with short descriptions
   **Tests** — the output lines of `write-tests`: what was written, the result, what is left for the real page; or why the task needs no tests. Tests that were written but did not run are the first line of the whole report
5. **Task board** — where the task source moved (`done/MM-YYYY/DD-MM-YYYY/...`), whether later tasks of the plan got a note about changes, and whether the plan was archived

### Testing Instructions
6. **How to test** — the short form of the `## Testing` block (step 3.5) for a user who knows the app, and the path of the file with the full one. Complete in coverage, brief in form:
   - one line per step: `дія → що має статись`;
   - every part of the task, the first visit with no data, edge cases and refusals, and separately what only the user can check; nothing is replaced with "see the file";
   - obvious things are not explained; a text is quoted only when it has to be compared word for word.

### Status
7. **Progress** — how many tasks are done out of total (done/total)

### Testing Mode Message
With `Browser: yes` (a task without tests — without the sentence about them):
> 🧪 Задача виконана, автотести пройшли на підмінених відповідях API. З реальним бекендом вона ще не перевірялась — це зробить QA-задача в кінці плану. Якщо перевіриш вручну і знайдеш зауваження чи баги — пиши, виправлю. Коли буде все ок — запусти `/run-tasks` для наступної задачі.

A `backend` task with `Api: yes` (whatever `Browser` says):
> 🧪 Задача виконана, автотести пройшли на реальній тестовій базі. На запущеному API її ще не перевіряли — це зробить QA-задача в кінці плану. Якщо перевіриш вручну і знайдеш зауваження чи баги — пиши, виправлю. Коли буде все ок — запусти `/run-tasks` для наступної задачі.

A `backend` task with `Api: no` — the same message without the sentence about the `QA` task. Its api tests were written but did not run → no sentence about tests that passed.

Any other task with `Browser: no`:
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

The research → check → implement → test → verify cycle for a single task:

### 1. Research
- Read the task's full entry in tasks.md, every section of it. `Decisions` are the user's verbatim answers and notes from finished tasks — treat them as requirements: where they disagree with the rest of the entry, `Decisions` win, and the newest one wins among them
- An entry with `Implementation Steps` and no `Done When`: use the steps as the approach, and take the criteria from `What`, `States and Texts` and the task's `Source`
- Read the task's `Source` in full — the `.md` file, or every file in the task folder
- Read matched design docs (`*__design.md`) **fully**; read screenshots for visual tasks (task folder, `tasks/screenshots/`)
- Read the existing components/services/hooks the plan references — verify they exist and learn their API (props, signatures)
- Read 1-2 reference implementations to match the project's patterns
- Confirm API endpoints exist (swagger / existing code) — **never invent** endpoints, field names, or response shapes. An endpoint that an earlier `backend` task of this plan created is read in its code: the code wins over the contract in the entry, and a difference is named in the report
- Backend tasks: check that the test database answers and that the code has no migrations the local database has not applied yet. A missing database or environment variable is a blocker to name now, not after the code is written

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
- **Backend / fullstack tasks:** follow the `backend-work` skill — the contract of `### API` exactly, every refusal included; the schema of `### Data` only through a migration whose SQL you read; migrations run on the local and the test database only
- If a question comes up → go through "Before Asking the User" first; ask via AskUserQuestion only what remains, then append the answer verbatim to the task's `Decisions` in tasks.md (see "tasks.md Updates")

### 4. Write the Tests
Invoke the `write-tests` skill for every task that adds, changes or removes logic. A task that changes only a text, a colour or a spacing needs no tests: one line with the reason goes to the report.
- The `### Tests` section of the entry says what to cover. The result may need more cases than the plan saw, or other files: write what the code needs. An entry without this section → take the cases from `Done When` and `States and Texts`
- A bug fix starts with the test: it is written in cycle step 3, before the fix, and has to fail first
- Everything a mock had to guess about the backend joins the `Real page` points of the plan and goes to the testing instructions
- After the first green run open the e2e screenshots of this task: a broken layout is fixed now, not left to the `QA` task

### 5. Verify
- Check the result against `Done When` point by point. A point that is not met is finished now or named in the report; a point that only the real page can show goes to the testing instructions
- The tests of this task, the whole unit set, the e2e specs whose pages it changed and the api files whose modules it changed are green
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

Ask when the answer changes how the feature behaves, the balance or numbers of the plan, the scope or the API contract; when a migration loses or rewrites existing data; when the action cannot be undone; when a test would be weakened, skipped or removed; or when you do not understand how the feature is meant to work. Ask the open questions together in one AskUserQuestion, record the answers in `Decisions`, and mention them in the report so the user sees what the plan missed.

---

## Single Task Mode

1. Execute one task per invocation; the user reviews each result before the next one starts
2. **After the task is done — you are in TESTING & FIXING MODE:**
   - If the user reports issues → fix them immediately
   - If the user asks for changes → implement them
   - A fix or a change of logic updates the tests too: a reported bug first gets a test that shows it
   - Run `format`, `check-errors` and the tests of the changed code after every fix
   - If a fix or a change changes what or how to test — update this task's subsection in the `## Testing` block (the file may already be in `done/`), so it describes the final behaviour
   - If it changes something a later task relies on — pass it on (section **tasks.md Updates**)
   - Do not run `test-dev` — with `Browser: yes` or `Api: yes` the fix is checked by the `QA` task together with everything else
   - Stay on this task until the user is satisfied
3. The next task starts only when the user runs `/run-tasks` again

---

## Testing Instructions in the Task File

Before the task is set to `done`, the full testing instructions are written into the task's own file; the report carries their short form. They move to `done/` together with the task, and the `QA` task compiles them into one file for QA later. With `Browser: yes` it also reads from them which steps the tests already prove and which have to be checked on the real page. They are used in another session without this task's context — so they must be complete on their own: the steps a test covers are written in full too, because a person goes through them by hand.

- **Where:** the task's `Source` `.md` file; for a task folder — its main description file; for a task with several `Source` entries — the first one.
- **Block:** `## Testing` at the bottom of the file. If the file has a `## Blocked` block, `## Testing` goes right above it — `## Blocked` always stays last. Nothing else in the file changes.
- **One subsection per task:** `### Task N: <title exactly as in tasks.md>` — the `QA` task finds the instructions by this heading. Tasks that share one `Source` each get their own subsection inside the same `## Testing` block. An existing subsection of this task is replaced; subsections of other tasks stay untouched.
- **Content:** in Ukrainian, every step in full. Write them for someone who does not read the code: every step is an action and the expected result. Cover every role, state and edge case of the task (empty state on the first visit, errors, validation, direct URL), not only the happy path. Every step relies on behaviour you saw in the code — no steps added "because it is logical".
- **After the steps — two lists for the `QA` task:**
  - `Автотести:` — every test file of the task and the steps or edge cases it covers. A step that no test covers is not listed: the `QA` task checks it on the real page. No tests → `Автотести: немає — <причина>`;
  - `Перевірити на реальній сторінці:` — what the mocks had to guess and what they cannot show: which field or answer, where to see it, and what is unclear about it. Nothing → `нічого`. A backend task keeps this heading: there it holds what the tests replaced (a letter, a payment, another service).
- **Backend tasks.** A step is a request and its answer: the method and the path, the role, the body, then the expected status and what is in the body. The prerequisites name the start script, the address of the API, the migrations to apply and the new environment variables by name, without values. A step is written so that it can be repeated in Swagger UI, Postman or `curl`; no real tokens and passwords, only a role:

```markdown
1. **Видалення свого item**: `DELETE /api/v1/items/:id` під юзером, який створив item. Очікується: 204, item зник зі списку `GET /api/v1/items`.
2. **Видалення чужого item**: той самий запит під іншим юзером. Очікується: 404, item лишився у власника.
```

The format of the block, with a page as the example:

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

Автотести:
- `e2e/items.spec.ts` — кроки 1-3, порожній список, роль viewer
- `src/hooks/use-items.test.tsx` — скидання сторінки при пошуку, повернення на попередню сторінку

Перевірити на реальній сторінці:
- Колонка Owner: swagger описує `ownerName` просто як `string`, неясно, чи це повне імʼя, чи логін.
```

---

## QA Task

The last task of every plan has ID `QA` and Type `qa` (added by `/plan-tasks`). It compiles the `## Testing` subsections of all `done` tasks of this plan into one `qa.md`, which the user hands to QA. By now every task has its own tests, so the check of the plan is: run the whole set, look through the e2e screenshots to see that the design and the styles are intact, and open the real page or call the running API only for what the tests do not show. The whole set also catches later tasks breaking what earlier ones delivered. It is picked only under the rule from Step 2.5.

### Steps
1. Update status.md → `running`.
2. **Collect the tasks** from status.md: every `done` task except `QA`, and every `blocked` task with its Blocker text.
3. **Find the instructions.** For each `done` task, find its `### Task N: <title>` subsection inside a `## Testing` block: search the day folders `done/MM-YYYY/DD-MM-YYYY/` dated from the plan's `Created` date onward, starting with the month folder of that date (compare the names as dates, not as strings; a board from before the month folders may still hold flat `done/DD-MM-YYYY/` folders — search those too), then `todo/` and `blocked/` (a `Source` shared with a blocked task moves to `blocked/` together with the instructions). Also read the task's entry in tasks.md (What, States and Texts, Decisions) for context.
   - No subsection found (the task was done before this flow existed, or the user moved the file) → compose the steps from the tasks.md entry and the code, and name these tasks in the report.
   - The tooling task («Налаштувати тести», `Source: none`) has no instructions and does not go into `qa.md`.
   - Note the `Автотести` and `Перевірити на реальній сторінці` lists of every subsection for items 7 and 8. A task that changed logic but has no tests is named in the report, and its steps are checked on the real page.
4. **Collect the prerequisites.** Environment, URLs, roles, accounts and test data come only from the instructions, the project `CLAUDE.md`, README and `.env.example`. Never invent them: if something is missing, write it more generally and name the gap in the report.
5. **Compose the file** by the rules and the template below.
6. **Write** `done/MM-YYYY/DD-MM-YYYY/qa.md` (today, from `currentDate` converted to DD-MM-YYYY), creating the folder with `mkdir -p`. Never overwrite: if `qa.md` already exists — use `qa-2.md`, `qa-3.md`.
7. **Unit and api tests** — run each whole set once (unit — `<pm> run test`; api — the `test:e2e` script of the backend; full output), unless the plan has `Tests: none`. They do not depend on each other: start them in one call, in parallel. In a monorepo run them in every app the plan changed. A red test: find the cause first — a later task broke the code, or it changed the behaviour on purpose and the test is outdated — and fix the code or the test by the rules of «Межі змін» in the global CLAUDE.md.
8. **E2e, the real page and the running API** — only with `Browser: yes` or `Api: yes`; with neither go to item 9. Invoke the `test-dev` skill via the Skill tool. With `Browser: yes` it runs the whole e2e set, reviews the screenshots and checks the rest on the real page; with `Api: yes` it sends requests for the backend steps no test covers. Pass in the arguments:
   - which of the two are on: `Browser`, `Api`;
   - the scenario: the whole `qa.md`;
   - the run slug: `<goal-summary>` (the skill puts it into the run folder `DD-MM-YYYY-dev-test-<goal-summary>`);
   - the result of the unit and api tests, for the header of its report;
   - for every task: which steps of `qa.md` its tests cover (file and steps), and its points for the real page;
   - for every task the file covers: its `Test Setup` from tasks.md (accounts, data, allowed destructive actions), its Type and its design refs (`visual` / `mixed` tasks get the design comparison).

   For every ❌ name the task whose behaviour is broken (the scenario lists its tasks). A clear bug in the code of this plan is fixed by the skill's rules — with `format` / `check-errors` after the fix; if the fix changes the behaviour, update that task's `### Task N` subsection and the matching part of `qa.md`. Every fixed task gets its own commit line in the report (`fix: ...`), because the task it belongs to is already committed. A cause in the half of the project that is not ours is only recorded, without a question. Anything else — the skill asks the user, and the answer goes to the `Decisions` of the broken task.
9. Update status.md → `done`. The `QA` task has no `Source`, so there is nothing to move; the plan is archived to the same `done/MM-YYYY/DD-MM-YYYY/` (Move Finished Tasks, step 2).
10. **Report** (below) and enter testing mode: the user may ask to change the file — edit it and keep the rules below; after a fix run the tests of the changed code and, with `Browser: yes` or `Api: yes`, re-run the affected real-page and API steps with `test-dev` in the same run folder.

No `design-work`, no `backend-work` and no `## Testing` block for this task. It changes code only when the tests, the real page or the API showed a bug.

### Composition Rules
The file is a single testing pass through everything the plan delivered, not a concatenation of the task subsections:
- **Scenarios by feature or user flow**, not by task order. When several tasks touch the same page or flow, they form one end-to-end scenario, and the shared setup is written once.
- **Duplicates are merged.** If instructions contradict each other (a later task changed the behaviour an earlier one describes), the later task wins — it is the final behaviour; check the code if unclear.
- **Each scenario names the tasks it covers** by their titles, so QA can map a bug to a task.
- **Written for QA, who does not read the code:** no file paths, component names or code identifiers in the steps. The `Автотести` lists stay in the task files. A point of `Перевірити на реальній сторінці` becomes a normal step, with the expected result taken from what the real page showed (update `qa.md` after item 8). UI texts, URL paths and role names stay exactly as in the app. Dev-only commands (`pnpm dev`, local ports, migrations) go into `Передумови` once, not into the steps.
- **An endpoint with a page is checked through the page.** When the plan delivered both, the scenario is the user flow, and the endpoint gets its own steps only for what the page cannot show: a foreign record, a missing right, a body the form does not let through. An endpoint without a page forms a scenario of requests: method, path, role, body, expected status and answer.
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
1. First, what needs attention: ❌ that wait for the user's decision; a part of the check that did not run — the api or the e2e set, the real page, the running API — and what therefore stays unchecked; tasks that changed logic but have no tests; tasks without a `## Testing` subsection (their steps come from the plan and the code — check them first), gaps in the prerequisites, blocked tasks left out.
2. The result of the unit and api tests in one line, then the output block of `test-dev` as is, plus the broken task for every ❌. With neither `Browser: yes` nor `Api: yes` — one line instead of the block: which runs are off for this plan, so no task of it was tested in the browser or on the running API. With one of them off — one more line that names it.
3. The path to `qa.md` and how many tasks and scenarios it covers.
4. Task board — where the plan was archived, and which entries are still in `todo/`: they are planned next with `/plan-tasks` or `/sort-and-plan`.
5. Progress (done/total).
6. The message (name only what really ran; with `Browser: no` — without the part about the screenshots and the real page; with `Api: yes` — plus «реальні запити до API пройдені»):

> 🧪 QA-файл готовий. Автотести прогнані, скріншоти переглянуті, неочевидне перевірено на реальній сторінці. Якщо треба щось змінити в інструкції — пиши, виправлю. План завершено.

Commit lines only if this task fixed code or tests — then the `fix: ...` messages, one per fixed task, each alone in its own fenced code block, are the last elements of the report.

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

1. Ask the user via AskUserQuestion first — most blockers are resolved in one answer, and the answer goes to `Decisions`. When the missing piece belongs to the half of the project that is not ours (global CLAUDE.md, «Межі змін», «Чия це половина»), adding it ourselves is never one of the options.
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
2. **Follow the Task Execution Cycle** (section above) for research/check/implement/test/verify; the `QA` task follows **QA Task** instead
3. **Testing instructions go into the task file** before the task is `done` — the report alone is not enough; the `QA` task relies on them
4. **Tests belong to the task, the real page to the `QA` task** — a task that changes logic is not `done` without its tests (`write-tests`), unless the plan has `Tests: none`. `test-dev` runs at most once per plan, in the `QA` task with `Browser: yes` or `Api: yes`; a check that failed to run is named in the report, never hidden
5. **No plan approval** — the plan in tasks.md is already approved; stop only for a real discrepancy or gap (cycle step 2)
6. **Go through "Before Asking the User"** before every question; a decision you made yourself is always visible in the report
7. **Update status.md after EACH state change**
8. **tasks.md is read-only** except for appending to `Decisions` of the current task and of the later tasks its result affects (see "tasks.md Updates")
9. **NEVER skip the report step** — even for simple tasks; the report ends with the commit line (the `QA` task has them only if it fixed code or tests)
10. **Testing mode after completion** — user feedback → fix → re-verify; scope changes requested in testing mode go to `Decisions`
11. **Never pick a `blocked` task or a task with blocker text** — only the user (or `/sort-and-plan`) unblocks tasks
12. **Never read or touch `waiting/`**; never delete or overwrite task files — only move them with `mv -n`; the only edits inside a task file are its `## Testing` and `## Blocked` blocks
