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
- Ad-hoc — write the scenario first, in this format, into the «Сценарій» section of `report.md`. Every step relies on behaviour you saw in the code; cover the edge cases of the change (empty state on first visit, errors, validation, roles, direct URL), not only the happy path.
- If the scenario itself is wrong (the code follows the requirements, the step does not) — correct the scenario (and the `## Testing` subsection it came from) instead of the code, and name it in the report.

## Step 3: Log In

Engine, «Log In».

## Step 4: Run

Engine, «Run»: one Playwright script per scenario, statuses from the returned values and from the screenshots, findings outside the task's scope into `findings.md` right away. Responsive steps when the task has responsive requirements.

## Step 5: Failures

For every ❌, after the repeat from the engine's «A Failed Check»:

1. Find where the problem is born and name the cause: the code under test, a pre-existing bug outside it, the backend, test data, the environment, or a wrong scenario.
2. **Code under test, the fix is clear and inside the task's scope** → fix it, run `format` and `check-errors` (full output), re-run the scripts of the failed scenario and of the scenarios that touch the same code, record the run in «Історія прогонів». After 3 unsuccessful fix attempts for the same failure — stop and ask.
3. **Anything else** (backend, pre-existing bug, unclear expectation, scope change) → ask via AskUserQuestion: what you saw, the cause with evidence, the options (fix now / leave as a known issue / change the expectation). Record the answer where the caller keeps decisions (for `/run-tasks` — `Decisions` of the broken task in `tasks.md`). A step that stays ❌ after the answer goes to `issues.md` with its cause and the user's answer, whatever the cause — a failed step of the scenario is never moved to `findings.md`.
4. Stop the dev server by the engine's «Stop the Dev Server» once the run (with its fixes) is finished.

## Step 6: Documents and PDF

1. Bring `report.md` to its final state by the template below.
2. **`issues.md`** — engine, «issues.md»: one entry per step that is still ❌ after Step 5. Every step passes → no `issues.md`; delete the one left by a previous run together with `issues.pdf`.
3. **`findings.md`** — engine, «findings.md»: it already holds what you wrote during the run. Nothing was found outside the scope → there is no file, and none is created now.
4. **PDF** — engine, «PDF».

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

Omit empty sections.

## Output to the Caller

Close the skill with a short block in Ukrainian that the caller puts into its final report as is:

```
QA dev-test: ✅ 7 · ❌ 0 · ⚠️ 2 — .project-meta/qa/<run>/report.md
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
