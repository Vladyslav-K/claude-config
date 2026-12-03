---
name: test-dev
description: Developer's own browser test of work that was just finished, WITH fixes — runs the scenario the implementer wrote (the `## Testing` instructions and qa.md of /run-tasks, or an ad-hoc scenario for the change just made) in a real headless Chromium through the Playwright MCP, fixes clear bugs in the code under test and re-runs. Saves into .project-meta/qa/<run>/ report.md (every step with a screenshot), issues.md (only the steps that still fail; not created when everything passes), findings.md (bugs outside the task's scope; not created when there are none) and a PDF copy of each. Called by the QA task of /run-tasks once per plan, covering all done tasks; outside /run-tasks only when the user explicitly asks to test the change being worked on — «протестуй», «перевір у браузері», «прогони тест», «зроби і протестуй». NOT for an independent QA of tasks from done/ against their task text (that is test-independent) and NOT for a walk through the site without tasks (that is test-sanity). Never run it on your own initiative.
---

# QA Dev Test

## Additional context
$ARGUMENTS

Arguments from the caller: the scenario source (a `### Task N` subsection, a `qa.md`, or "ad-hoc" with a description of the change), the run slug, and any setup (roles, data) from the plan.

## Purpose

The developer's own test of finished work. Run a test scenario in the real app, record what actually happened, fix what is clearly broken in the code under test, and hand the user a report they can verify quickly. Only what you observed in the browser counts as passed.

This is one of three QA processes, and the only one that knows how the work was done and fixes what it finds:

| Skill | What is checked | Expectations come from | On a failure |
|-------|-----------------|------------------------|--------------|
| `test-dev` (this one) | the change or plan that was just finished | the implementer's scenario: `## Testing`, `qa.md`, the code | fixes the code under test, re-runs |
| `test-independent` | tasks from `done/` | only the task text, AC and designs | records, never fixes |
| `test-sanity` | the site or a page, no tasks | general "it works" | records, never fixes |

If the user asks for one of the other two, stop and use that skill instead.

## When It Runs

- **`/run-tasks`** — only in the `QA` task at the end of the plan (scenario = the whole `qa.md`, one pass over every done task). Regular tasks are not run in the browser.
- **Ad-hoc** — only when the user asks to test in the current request ("зроби X і протестуй"). No request → no browser test; the regular completion report tells the user how to check.
- A change with nothing observable in the browser (types, config, tooling, refactor without UI effect) → skip, and write one line with the reason instead of a report.

## Before You Start

Read `<skill dir>/../test-shared/engine.md` in full (`<skill dir>` — the base directory of this skill) before the first step. It holds the mechanics shared by the three QA skills: the files of a run, preflight, login, the Playwright script, the formats of `issues.md` and `findings.md`, the PDF step and `accounts.md`. The steps below name the engine section they use and add only what is specific to this process.

What this process sets for the engine:

- **Process:** `test-dev`; the run folder is `DD-MM-YYYY-dev-test-<slug>`. Slug: QA pass of `/run-tasks` → `<goal-summary>`; ad-hoc → `<short-summary>`.
- **A check** is a step of the scenario; **the scope** is the task or the plan under test.
- **App code:** may be read — the scenario and the selectors rely on it.
- **Data:** by the engine's «Safety on a real backend».
- **A failed check:** Step 5 of this skill.

## Mode

- **In thread** — the scenario holds one scenario (one `###` block of `qa.md`, or an ad-hoc scenario without groups): Steps 1–6 as written; this thread runs every script and reviews every screenshot.
- **Runner** — two or more scenarios: Steps 1–3, 5 and 6 stay in this thread, and Step 4 goes by «Runner Mode» — one `qa-runner` subagent per unit, one at a time. The screenshots, scripts and snapshots of a unit stay in its runner's context, and this thread keeps a short summary per unit, so a big plan does not fill this context.

---

## Step 1: Preflight

Engine, «Preflight».

## Step 2: Scenario

The scenario uses the one format shared by `## Testing`, `qa.md` and this skill:

```markdown
Передумови: сторінка, роль / акаунт, потрібні дані.

1. **Назва кроку**: що зробити. Очікується: що має бути видно.
2. ...

Крайні випадки:
- ...
```

- QA pass of `/run-tasks` — take the scenario as given; add the `Test Setup` of every task the scenario covers (passed by the caller, or from `tasks.md`) to the prerequisites of its scenarios. Scenarios that cover `visual` / `mixed` tasks get the design comparison (engine, «Run», item 9) against the design material of the task.
- Ad-hoc — write the scenario first, in this format, into the «Сценарій» section of `report.md` (in runner mode — of `parts/_head.md`, see «Runner Mode», «Documents»). Every step relies on behaviour you saw in the code; cover the edge cases of the change (empty state on first visit, errors, validation, roles, direct URL), not only the happy path.
- If the scenario itself is wrong (the code follows the requirements, the step does not) — correct the scenario (and the `## Testing` subsection it came from) instead of the code, and name it in the report.

## Step 3: Log In

Engine, «Log In». In runner mode, log in every account the run needs here and save its session to `.auth/`: a runner cannot ask the user for a code.

## Step 4: Run

Engine, «Run»: one script file per scenario on the runtime, statuses from `expect` and from the screenshots, findings outside the task's scope into `findings.md` right away. Responsive steps when the task has responsive requirements. In runner mode — «Runner Mode» below.

## Step 5: Failures

For every ❌, after the repeat from the engine's «A Failed Check»:

1. Find where the problem is born and name the cause: the code under test, a pre-existing bug outside it, the backend, test data, the environment, or a wrong scenario. In runner mode the ❌ comes from a runner's summary: open its fail screenshot and the code at the cause it named, and confirm the cause yourself before any fix; a re-run is a new runner for the unit («Runner Mode»).
2. **Code under test, the fix is clear and inside the task's scope** → fix it, run `format` and `check-errors` (full output), re-run the scripts of the failed scenario and of the scenarios that touch the same code, record the run in «Історія прогонів». After 3 unsuccessful fix attempts for the same failure — stop and ask.
3. **Anything else** (backend, pre-existing bug, unclear expectation, scope change) → ask via AskUserQuestion: what you saw, the cause with evidence, the options (fix now / leave as a known issue / change the expectation). Record the answer where the caller keeps decisions (for `/run-tasks` — `Decisions` of the broken task in `tasks.md`). A step that stays ❌ after the answer goes to `issues.md` with its cause and the user's answer, whatever the cause — a failed step of the scenario is never moved to `findings.md`.
4. Stop the dev server by the engine's «Stop the Dev Server» once the run (with its fixes) is finished.

## Step 6: Documents and PDF

1. Bring `report.md` to its final state by the template below (in runner mode — «Runner Mode», «Documents»).
2. **`issues.md`** — engine, «issues.md»: one entry per step that is still ❌ after Step 5. Every step passes → no `issues.md`; delete the one left by a previous run together with `issues.pdf`.
3. **`findings.md`** — engine, «findings.md»: it already holds what you wrote during the run. Nothing was found outside the scope → there is no file, and none is created now.
4. **PDF** — engine, «PDF».

---

## Runner Mode

Every runner works through the session's one Playwright MCP — one browser, one tab. So **only one runner works at a time**: the next one starts only after the notification that the previous one finished, and this thread does not touch the browser while a runner works. Two runners at once would click in the same tab.

**Units.** One unit is one scenario of the file, ID `sNN` by its number (`s01`, `s02`). Neighbouring scenarios of up to ~4 steps each may share a unit of up to ~12 steps: the unit takes the ID of its first scenario, and each scenario keeps its own prefix. Steps are numbered `<scenario>.<step>` (`3.2`). Screenshots are `screens/sNN-MM-<slug>.png` (the runtime's `prefix: 'sNN-'`), scripts `scripts/sNN-<slug>.js`, the scenario's part of «Кроки» `parts/sNN.md`.

**Before the first runner** (this thread):
1. Steps 1–3: preflight with the runtime installed, the scenario split into units, every account logged in with its session in `.auth/`.
2. Look up the selectors of the project's loader, spinner and skeleton components in the code once; every brief passes them as `loaders`.
3. `mkdir -p .project-meta/qa/<run>/parts .project-meta/qa/<run>/scripts`.

**Brief** — the Agent tool with `subagent_type: "qa-runner"`. The runner knows only what the brief says:
- the project root, the app URL and API host, the path of `engine.md` (`<skill dir>/../test-shared/engine.md`), the run folder `<run>` and the run number;
- the unit's ID and its scenario text as is, with its prerequisites and the `Test Setup` of the tasks it covers;
- the accounts by ID, `loaders`, what the run may do with data (engine «Safety on a real backend» and the Test Setup);
- for `visual` / `mixed` tasks — the design material and the design comparison;
- for a re-run — «перепрогін після фіксу: <що змінено>».

**After each runner** only its summary is read. `parts/*.md` and the screenshots of passed steps are not opened in this thread: the runner already reviewed them, and its ✅ counts as observed.
- ❌ with a clear cause in the code under test → Step 5 right away, before the next runner. The re-run of the unit, and of the units that touch the same code, is a new runner with «перепрогін».
- ❌ with any other cause → note it and go on. The questions go to the user in one batch after the last unit (AskUserQuestion, up to 4 per call), and the answers are applied by Step 5.
- A blocker (a login that needs a code, a dev server that stopped answering) → solve it before the next runner; the queue does not go past it.

**Re-run of a unit:** the runner empties only `screens/sNN-*`, reuses `scripts/sNN-*.js` and rewrites `parts/sNN.md`. «Історія прогонів» gets a row «перепрогін sNN після фіксу …».

**Documents** (Step 6):
- `report.md` — this thread writes the header and the «Сценарій» section (ad-hoc) into `parts/_head.md`, ending with the `## Кроки` heading, and the sections after «Кроки» into `parts/_tail.md`, from the summaries. A later run of the same folder takes the earlier rows of «Історія прогонів» from the existing `report.md` (`sed -n '/^## Історія прогонів/,$p' report.md`). Then the file is glued without reading the parts:
  `cd .project-meta/qa/<run> && cat parts/_head.md parts/s*.md parts/_tail.md > report.md && rm parts/_head.md parts/_tail.md`
- `issues.md` — from the ❌ blocks of the summaries; they are complete, the parts are not opened.
- `findings.md` — already written by the runners.
- `parts/` and `scripts/` stay in the run folder for later re-runs; the PDF converts only `report.md`, `issues.md` and `findings.md`.

---

## report.md

Ukrainian. Steps are written for a reader who does not open the code; UI texts, URLs and role names exactly as in the app.

```markdown
# QA: <назва задачі або флоу>
_Дата: DD-MM-YYYY · Прогін N · процес: test-dev_

**Результат:** ✅ 7 · ❌ 1 · ⚠️ 2
**Сценарій:** `done/MM-YYYY/DD-MM-YYYY/qa.md` | ad-hoc (нижче)
**Середовище:** http://localhost:3000 · API <хост> · 1440×900
**Акаунти:** admin, employee-01

## Сценарій
<лише для ad-hoc: сценарій у спільному форматі>

## Кроки

### 1. Список ✅
Дія: відкрити `/items`.
Очікується: таблиця з 6 колонками.
Фактично: як очікується.
![01](screens/01-items-list.png)

### 2. Пошук ❌
Дія: ввести "abc" у Search.
Очікується: лишаються рядки з "abc".
Фактично: список не змінився, запит без параметра search.
![02](screens/02-search.png)

## Проблеми
- ❌ Крок 2 — причина: <механізм>. Статус: виправлено в прогоні 2 | чекає рішення юзера (issues.md, #1) | лишено як відомий баг за рішенням юзера (issues.md, #1)

## Консоль і мережа
- <неочікувані помилки консолі, 4xx/5xx з URL і статусом; "чисто", якщо нічого>

## Перевір сам
- ⚠️ Крок 5 — лист з інвайтом: пошту перевірити не можу.

## Створено під час тесту
- employee-01, employee-02, компанія "QA Company 1" — записано в `accounts.md`

## Історія прогонів
| Прогін | Дата | Результат | Що змінилось |
|--------|------|-----------|--------------|
| 1 | DD-MM-YYYY | ✅ 6 · ❌ 1 | — |
| 2 | DD-MM-YYYY | ✅ 7 | фікс параметра search |
```

Omit empty sections. In runner mode the steps are numbered `<scenario>.<step>` (`### 3.2 Пошук ❌`, `![3.2](screens/s03-02-search.png)`), and issues.md names them the same way («У звіті: крок 3.2»).

## Output to the Caller

Close the skill with a short block in Ukrainian that the caller puts into its final report as is:

```
QA dev-test: ✅ 7 · ❌ 0 · ⚠️ 2 — .project-meta/qa/<run>/report.md
Режим: <в потоці | runner — N юнітів, M перепрогонів>
Не проходить: <N — .project-meta/qa/<run>/issues.md, коротко по кожній | "проблем немає, issues.md не створено">
Виправлено під час тесту: <коротко, або "нічого">
Чекає рішення: <❌, які лишились, або "нічого">
Перевір сам: <⚠️ кроки>
Знахідки поза скоупом: <N — .project-meta/qa/<run>/findings.md, коротко по кожній | "немає, findings.md не створено">
Створені акаунти: <ID або "нових немає">
Dev-сервер: <запускав і зупинив | вже працював>
PDF: <report.pdf, issues.pdf, findings.pdf (ті, що створені) — скріншоти містять реальні дані стенду (email тестових акаунтів), перед пересиланням назовні переглянь | не створено — причина>
```

If the test did not run (no MCP, the dev server did not start, a login the user could not provide) — the block says exactly that, and the caller must not describe the change as tested.

## Rules

The engine's «Common Rules», plus:

1. **Never run on your own initiative** — only from `/run-tasks` or on the user's explicit request.
2. **Fix only the code under test and only when the cause is named**; everything else is a question to the user.
3. **`issues.md` shows what still fails** — a step fixed during the run is not in it; no ❌ left → no file.
4. **Not the independent QA** — this process trusts the implementer's scenario. Checking tasks against their task text is `test-independent`; a walk through the site without tasks is `test-sanity`.
5. **Runner mode: one runner at a time** — every runner works in the session's one browser; the next starts only after the previous one's notification, and this thread does not touch the browser in between.
