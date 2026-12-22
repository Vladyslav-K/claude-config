---
name: test-independent
description: Independent black-box QA of finished tasks against the task text only, WITHOUT fixes — takes tasks from .project-meta/tasks/done/ (every task of a given day — «зроби незалежне QA за 27.11.2026» — or the tasks the user names), copies them to .project-meta/tasks/qa/ as the working set of the run (the originals stay untouched in done/, the user clears the copies afterwards), turns the task description, acceptance criteria and designs into a checklist of requirements and checks every requirement in a real browser through the Playwright MCP, and the requirements of backend tasks with real HTTP requests to the running API. Deliberately ignores how the task was implemented — never reads the `## Testing` block, tasks.md, qa.md, earlier reports or the app code, and never fixes anything — so the result shows where the app deviates from the task file the client reads. Saves into .project-meta/qa/<run>/ report.md (every requirement), issues.md (only the requirements that are not met; not created when all are met), findings.md (bugs outside the tasks; not created when there are none) and a PDF copy of each. Use only when the user asks for an independent QA or acceptance of done tasks — «незалежне QA», «QA за <дата>», «перевір задачі з done як QA», «приймання задач X і Y». NOT for testing a change you just made or a /run-tasks plan (that is test-dev) and NOT for a walk through the site without tasks (that is test-sanity). Never run it on your own initiative.
---

# QA Independent

## Additional context
$ARGUMENTS

Arguments from the user: a date or several dates («за 27.11.2026», «за вчора»), or the tasks to check (names, numbers, file names), and optionally roles, viewports or an environment.

## Purpose

Work as a QA engineer who was not in the room while the tasks were being done. The only thing you know is what the task file says. You check the app against that text and report every place where the two differ. The client accepts the work by the task file, so the user needs to see exactly those differences — including the ones that were agreed with the developer on the way and never written into the task.

This is one of three QA processes:

| Skill | What is checked | Expectations come from | On a failure |
|-------|-----------------|------------------------|--------------|
| `test-dev` | the change or plan that was just finished | the implementer's scenario: `## Testing`, `qa.md`, the code | fixes the code under test, re-runs |
| `test-independent` (this one) | tasks from `done/` | only the task text, AC and designs | records, never fixes |
| `test-sanity` | the site or a page, no tasks | general "it works" | records, never fixes |

If the user asks for one of the other two, stop and use that skill instead.

## The Independence Rule

The expected result of every check comes from the task and from nothing else. This rule is the reason the skill exists; when it is broken, the report repeats the implementer's view and is worthless.

**Requirement sources — read them:**
- the task file without its `## Testing` and `## Blocked` blocks (see «Reading a task» below);
- every other file of a task folder: screenshots, design files, notes;
- the materials the task points to as its specification: shared `tasks/screenshots/`, a design file, a section of a document in the repo (`docs/…`) — only the part the task names.

**Never read, in any way (Read, cat, grep with output, a subagent):**
- the `## Testing` block of a task file — the implementer wrote it from the finished code;
- `tasks.md`, `status.md`, `qa.md` and their numbered copies (`tasks-2.md`, `qa-2.md`) anywhere on the board — the plan, the developer's decisions and the developer's test file;
- every run folder in `.project-meta/qa/` except this run's own (the developer's test reports live there), PR descriptions and other reports in `.project-meta/files/`;
- the app's source code, tests, git log, diffs and commit messages.

**Technical reads that are allowed**, only to launch the app and to log in: `package.json`, the lock file name, the launch and environment sections of the project `CLAUDE.md` and README, `.env.example`, `.project-meta/qa/accounts.md`. For HTTP checks also the swagger document that the running API publishes (`/docs-json`, `/api-json`, or the address the README names): it is the navigation of an API, and it shows how to call an endpoint the task names only by its meaning. Nothing found there becomes an expectation: a difference between the task and the swagger is ❌, not a correction of the task.

**What you already know.** If this session (or its summary) holds knowledge of how these tasks were implemented, what was agreed in the chat, or what the developer's test showed — none of it is a source. A deviation that was agreed with the user during the work but is not in the task file is still ❌: the user decides what to do with it, not you.

**Reading a task.** Never open a task `.md` with `Read`. Print it through the filter that drops the two blocks added after the task was written:

```bash
awk '/^## /{skip = ($0 ~ /^## (Testing|Blocked)[[:space:]]*$/)} !skip' "<task file>"
```

Use the same filter for every `.md` of a task folder. Find tasks by file name, or by title with commands that print only file names or the first line (`ls`, `find`, `grep -l`, `head -1`).

## Before You Start

Read `<skill dir>/../test-shared/engine.md` in full (`<skill dir>` — the base directory of this skill) before the first step. It holds the mechanics shared by the three QA skills: the files of a run, preflight, login, the Playwright script, the formats of `issues.md` and `findings.md`, the PDF step and `accounts.md`. The steps below name the engine section they use and add only what is specific to this process. A task that requires something of an endpoint, not of a page → read `<skill dir>/../test-shared/http.md` too and check it by its «Preflight» and «Run». The log of the server, which that file reads for the cause of a 500, is allowed; the code it points to is not.

What this process sets for the engine:

- **Process:** `test-independent`; the run folder is `DD-MM-YYYY-independent-<slug>`. Slug: a run by date → `tasks-DD-MM-YYYY` (the date of the day folder); a run by named tasks → a short summary of their names.
- **A check** is one requirement of a task; **the scope** is the requirements of the tasks of this run.
- **App code:** off limits. Selectors and loaders are learned from the page itself (`browser_snapshot`, `browser_find`).
- **Data:** by the engine's «Safety on a real backend» — a requirement may need a created entity; it is recorded in `accounts.md`.
- **A failed check:** recorded, never fixed (Step 7).

## Board

```
.project-meta/tasks/
├── done/MM-YYYY/DD-MM-YYYY/   # Finished tasks by completion date; the source of this skill
└── qa/                        # Copies of the tasks taken into independent QA; the user clears this folder
```

A task is a single `.md` file or a folder with the task description and its related files. The plan archive that lies in the same day folder — `tasks.md`, `status.md`, `qa.md` and their numbered copies — is not a task: it is never copied and never read.

The originals in `done/` are never moved, renamed or edited. `tasks/qa/` holds only copies: the run works with them, and they stay there after the run — the user clears the folder, this skill never deletes anything in it.

---

## Step 1: Find the Tasks

1. **By date.** Convert the date to DD-MM-YYYY («сьогодні» and «вчора» from `currentDate`). The tasks are every entry of `done/MM-YYYY/DD-MM-YYYY/` except the plan archive; a board from before the month folders may hold a flat `done/DD-MM-YYYY/` — look there too. Several dates → the tasks of each of them. No folder or no tasks for the date → say so, list the dates that exist nearby, and stop.
2. **By name.** Find each named task under `done/` by its file name, number or title. No match → say which task was not found and where you looked; a match in `todo/` or `blocked/` means the task is not finished — name it and leave it out. Several matches for one name → ask which one via AskUserQuestion, with the path and the title of each.
3. Nothing left to check → stop with that message; nothing is copied.

## Step 2: Preflight

Engine, «Preflight». When the Playwright MCP is not available, stop here: no task has been copied yet. If every task is about an API without a page, the MCP is not needed; if only some are, ask the user whether to check those alone. The warm-up is done after Step 4, when the pages are known — only the paths the tasks name.

## Step 3: Copy the Tasks to `tasks/qa/`

1. `mkdir -p .project-meta/tasks/qa`.
2. Copy every task — `cp -n` for a file, `cp -rn` for a task folder — and check that the copy is there. The original stays in `done/` exactly as it was.
3. **The name is already taken in `tasks/qa/`** (a copy from an earlier run that the user has not cleared yet, or two tasks of this run with the same name from different days):
   - the content is the same as the original (`cmp -s` for a file, `diff -rq` for a folder) → it is the same copy, use it;
   - the content differs → nothing is overwritten: the new copy goes into a subfolder named after the task's day (`qa/13-11-2026/05-sockets.md`);
   - that name is taken by other content too → stop and ask the user to clear `tasks/qa/` (plain text, open question).
4. From here on the run reads the tasks from the copies made in this step. Remember for every copy where its original lies: the documents of the run name the original path in `done/`.

No task file is edited at any point of the run — neither the original nor the copy.

## Step 4: Requirements

Read every task by «The Independence Rule» and turn it into a checklist. The checklist is written into `report.md` (the tasks table and one `###` block per requirement, without statuses yet) **before the app is opened**: an expectation that is fixed in writing cannot drift towards what the app happens to do.

- **One requirement — one observable expectation.** «Таблиця з пошуком і видаленням» is three requirements: the table, the search, the deletion. Every text, state, role, validation rule and edge case the task states is its own requirement.
- **Quoted, not retold.** Every requirement carries the exact words of the task and the section they come from («Що зробити», «Готово, коли», AC, the design file name). A requirement you cannot quote does not exist.
- **Designs are requirements.** Every screen in the task's design material gets a requirement «відповідає дизайну <файл>», checked by the engine's design comparison at the design's viewport: every visible difference in layout, order, texts, number of elements, colours and spacing is listed. Responsive requirements of the task are checked at the viewports it names.
- **Nothing added.** Do not invent requirements the task does not state, however reasonable they seem. One thing is implied by every requirement: its action completes without an error screen, a failed request or an uncaught console error — when that happens, the requirement is ❌.
- **Out of scope stays out.** What the task lists as not included («Що не входить») is not checked and goes to «Не входить у перевірку». If you notice that such an item is present in the app anyway, it is a finding (`спостереження`), not a failure.
- **The channel** follows the words of the task: what a person sees or does → the browser; a method, a path, a status, a field of an answer, access to an endpoint → an HTTP request. A requirement about both is two requirements.
- **Not observable from outside** (types, refactoring, internal storage, an index, a migration, documentation, tooling) → ⚠️ «не перевіряється ззовні». The code and the database are not opened to confirm it.
- **Ambiguous text.** Do not pick the reading the app happens to satisfy. The app meets every reasonable reading → ✅; fails every one → ❌; otherwise ⚠️ with the readings and what is actually there.
- **Tasks that contradict each other.** When a later task of this run explicitly changes what an earlier one requires, the earlier requirement gets ⚠️ «замінена вимогою <N.M>» and the later one is checked. A change that no task file states is not a reason — the requirement is checked as written.
- **Order.** Tasks go by the number in their file name, then by day.

How to reach a feature is not in the checklist yet: you find the way in the app itself, as a tester does — from the navigation, from the URL the task names, from what the pages show.

## Step 5: Log In

Engine, «Log In». The roles are the ones the tasks name; a task without a role is checked with the account that can see the feature.

## Step 6: Run

Engine, «Run», with the black-box differences:

- **Requirements grouped by page or flow** form one script; unrelated requirements are independent checks and go on after a failure (`continueOnError: true`).
- **Selectors and loaders only from the page**: one `browser_snapshot` per page before its script, `browser_find` for a single element. UI texts quoted in the task are used exactly — a text that is not found as written is evidence, not a reason to search for a similar one.
- **Reaching the feature.** If the feature cannot be found from the navigation, the URL in the task or the pages around it: the task names its entry point and it is not there → ❌; the task is silent about it → ⚠️ «не знайшов, як дістатись» with where you looked. Preconditions the app needs and nobody documented (seed data, a feature flag, a hidden menu) are named the same way — the user answers and asks for a re-run.
- **Status by the quote.** Compare what the browser shows with the quoted words: an exact text differs by a word, a column is missing, an element is in another place than the design shows — ❌. "Close enough" and "works in another way" are ❌ with the difference described; the user decides whether it matters.
- **An endpoint** is called exactly as the task writes it. The path, the status or the field differs from the quote → ❌, also when the swagger agrees with the app. The task names no path → take it from the swagger and write in «Дія» where it came from.
- **Around the requirement.** Where the task states an expectation for an edge case (empty state, invalid input, another role, direct URL), it is a requirement and is checked. Where the task is silent, try the obvious ones briefly; for an endpoint these are a request without a session, a record of another user and an invalid body. Behaviour that is plainly broken (a crash, an error screen, lost input, a 500, somebody else's data in the answer) goes to `findings.md` with the task named — never as ❌, because no requirement states it.

## Step 7: Failures

For every ❌, after the repeat from the engine's «A Failed Check»:

1. Record what is seen: the screenshot (for an endpoint — the request and the response), the exact difference from the quote, the steps from entering the app, the console errors and the failed requests of that step (URL and status).
2. «Причина» holds only what the browser shows: a status code with its URL, a console error text, or `не встановлено — код не читався`.
3. **Nothing is fixed and nothing is asked.** No code is opened, no AskUserQuestion about the failure, no scenario is adjusted to make the check pass. The run goes on to the next requirement.
4. Stop the dev server by the engine's «Stop the Dev Server» once the run is finished.

## Step 8: Documents and PDF

1. Bring `report.md` to its final state by the template below: every requirement has a status. Paths to task files are the original ones in `done/`.
2. **`issues.md`** — engine, «issues.md»: one entry per ❌ requirement. «Задача» names the task and its file, «У звіті» the requirement number (`вимога 1.2`), «Очікується» is the quote from the task, the line «Рішення юзера» is left out. Every requirement is met → no `issues.md`; delete the one left by a previous run together with `issues.pdf`.
3. **`findings.md`** — engine, «findings.md»: it already holds what you wrote during the run, each finding with the task it was noticed in. Nothing was found → there is no file, and none is created now.
4. **PDF** — engine, «PDF».

**Re-run** («перепровір», after the user fixed something): the same run folder, the same checklist, the whole of it by default — a fix of one requirement can break another. Only the requirements the user names, when the user asks so; the others keep their status from the previous run, marked `з прогону N`. A task whose copy is no longer in `tasks/qa/` is copied again by Step 3.

---

## report.md

Ukrainian. Written for a reader who does not open the code; UI texts, URLs and role names exactly as in the app.

```markdown
# Незалежне QA: <задачі за DD-MM-YYYY | назви задач>
_Дата: DD-MM-YYYY · Прогін N · процес: test-independent_

**Результат:** ✅ 31 · ❌ 4 · ⚠️ 3 — вимог 38, задач 5
**Джерело вимог:** лише файли задач і матеріали, на які вони посилаються. Блок `## Testing`, план, попередні звіти й код застосунку не читались.
**Середовище:** http://localhost:3000 · API <хост> · 1440×900
**Акаунти:** admin, employee-01

## Задачі
| # | Задача | Файл | ✅ | ❌ | ⚠️ |
|---|--------|------|----|----|----|
| 1 | Список items з пошуком | `done/11-2026/27-11-2026/03-items-list.md` | 6 | 1 | 1 |

## 1. Список items з пошуком

### 1.1. Таблиця з 6 колонками ✅
Вимога: «На сторінці /items таблиця з колонками Name, SKU, Price, Stock, Status, Updated» — розділ «Що зробити»
Дія: відкрити `/items` під admin.
Фактично: як у вимозі.
![01](screens/01-items-list.png)

### 1.2. Пошук за назвою ❌
Вимога: «Пошук фільтрує список за назвою під час введення» — розділ «Готово, коли»
Дія: ввести "abc" у поле Search.
Фактично: список не змінюється, доки не натиснути Enter.
![02](screens/02-search.png)

### 1.3. Лист про видалення ⚠️
Вимога: «Після видалення власнику надходить лист» — розділ «Що зробити»
Не перевірено: пошту перевірити не можу.

### 1.4. Чужий item видалити не можна ✅
Вимога: «DELETE /items/:id чужого item повертає 404» — розділ «Готово, коли»
Дія: видалити item адміна під employee-01.
Фактично: як у вимозі.
Запит: `DELETE /api/items/7 · employee-01`
Відповідь: `404 · 3 ms · {"message":"Not Found","statusCode":404}`

## Не входить у перевірку
- Список items з пошуком — «Що не входить»: експорт у CSV.

## Консоль і мережа
- <неочікувані помилки консолі, 4xx/5xx з URL і статусом; "чисто", якщо нічого>

## Перевір сам
- ⚠️ 1.3 — лист про видалення.

## Створено під час тесту
- item "QA Item 1" — записано в `accounts.md`

## Історія прогонів
| Прогін | Дата | Результат | Що змінилось |
|--------|------|-----------|--------------|
| 1 | DD-MM-YYYY | ✅ 31 · ❌ 4 · ⚠️ 3 | — |
```

Omit empty sections.

## Output

Close the skill with this block in Ukrainian as the final text of the turn. What needs the user's attention goes first: a run that did not happen, then the failures.

```
Незалежне QA: ✅ 31 · ❌ 4 · ⚠️ 3 (вимог 38, задач 5) — .project-meta/qa/<run>/report.md
Задачі: <назви> — оригінали в done/<…> не чіпав; копії лежать у .project-meta/tasks/qa/, очисти теку сам
Не проходить: <N — .project-meta/qa/<run>/issues.md; по рядку на кожну: задача → вимога → що не так | "усі вимоги виконані, issues.md не створено">
Не перевірено: <⚠️ вимоги з причиною | "немає">
Знахідки поза скоупом: <N — .project-meta/qa/<run>/findings.md, коротко по кожній | "немає, findings.md не створено">
Джерело вимог: лише файли задач; `## Testing`, план, попередні звіти й код не читались
Створені акаунти й сутності: <ID або "нових немає">
Dev-сервер: <запускав і зупинив | вже працював>
PDF: <report.pdf, issues.pdf, findings.pdf (ті, що створені) — скріншоти містять реальні дані стенду, перед пересиланням назовні переглянь | не створено — причина>
```

If the run did not happen (no MCP, the dev server did not start, a login the user could not provide) — the block says exactly that, and the tasks are not described as checked.

## Rules

The engine's «Common Rules», plus:

1. **Never run on your own initiative** — only on the user's explicit request for an independent QA.
2. **The task file is the only source of expectations** — no `## Testing`, no plan, no earlier reports, no code, no memory of how it was done.
3. **The checklist is written before the app is opened**, every requirement with its quote.
4. **Never fix, never adjust** — a difference from the task is ❌ even when it looks intended or better than the task.
5. **Only failed requirements go to `issues.md`**; what no requirement states goes to `findings.md`; nothing is invented for either.
6. **Originals stay in `done/`** — never moved, renamed or edited; the run works with copies in `tasks/qa/`, never overwrites or deletes anything there, and leaves clearing the folder to the user.
7. **Never read or touch `waiting/`, `todo/`, `blocked/`** — this skill works only with `done/` and `tasks/qa/`.
