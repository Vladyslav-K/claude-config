---
name: test-dev
description: Developer's own test of work that was just finished, WITH fixes — runs the scenario the implementer wrote (the `## Testing` instructions and qa.md of /run-tasks, or an ad-hoc scenario for the change just made) in a real headless Chromium through the Playwright MCP, and for backend work with real HTTP requests to the running API, fixes clear bugs in the code under test and re-runs. In the QA pass of /run-tasks it first runs the whole e2e set and reviews its screenshots, and opens the real page only for the steps the tests do not cover. Saves into .project-meta/qa/<run>/ report.md (every step with a screenshot or with its request and response), issues.md (only the steps that still fail; not created when everything passes), findings.md (bugs outside the task's scope; not created when there are none) and a PDF copy of each. Called by the QA task of /run-tasks once per plan, covering all done tasks; outside /run-tasks only when the user explicitly asks to test the change being worked on — «протестуй», «перевір у браузері», «прогони тест», «зроби і протестуй». NOT for an independent QA of tasks from done/ against their task text (that is test-independent) and NOT for a walk through the site without tasks (that is test-sanity). Never run it on your own initiative.
---

# QA Dev Test

## Additional context
$ARGUMENTS

Arguments from the caller: the scenario source (a `### Task N` subsection, a `qa.md`, or "ad-hoc" with a description of the change), the run slug, and any setup (roles, data) from the plan. The QA pass of `/run-tasks` also passes which channels are on (`Browser`, `Api`) and, per task, which steps its tests cover and what has to be checked on the real page or on the running API.

## Purpose

The developer's own test of finished work. Run a test scenario in the real app, record what actually happened, fix what is clearly broken in the code under test, and hand the user a report they can verify quickly. Only what you observed counts as passed: in the browser, in a real response of the running API, or — in the QA pass — in a green e2e test together with its screenshot that you opened, or in a green api test.

This is one of three QA processes, and the only one that knows how the work was done and fixes what it finds:

| Skill | What is checked | Expectations come from | On a failure |
|-------|-----------------|------------------------|--------------|
| `test-dev` (this one) | the change or plan that was just finished | the implementer's scenario: `## Testing`, `qa.md`, the code | fixes the code under test, re-runs |
| `test-independent` | tasks from `done/` | only the task text, AC and designs | records, never fixes |
| `test-sanity` | the site or a page, no tasks | general "it works" | records, never fixes |

If the user asks for one of the other two, stop and use that skill instead.

## When It Runs

- **`/run-tasks`** — only in the `QA` task at the end of the plan (scenario = the whole `qa.md`, one pass over every done task). By then every task has its own tests, so the pass is mostly automated: Step 2.1 runs them and reviews the screenshots, and the real page is opened only for what they do not cover. Regular tasks run their own tests, not this skill.
- **Ad-hoc** — only when the user asks to test in the current request ("зроби X і протестуй"). No request → no browser test; the regular completion report tells the user how to check.
- A change with nothing observable either in the browser or in a response of the API (types, config, tooling, refactor without a visible effect) → skip, and write one line with the reason instead of a report.

## Before You Start

Read `<skill dir>/../test-shared/engine.md` in full (`<skill dir>` — the base directory of this skill) before the first step. It holds the mechanics shared by the three QA skills: the files of a run, preflight, login, the Playwright script, the formats of `issues.md` and `findings.md`, the PDF step and `accounts.md`. The steps below name the engine section they use and add only what is specific to this process. The scenario has steps that no page shows → read `<skill dir>/../test-shared/http.md` too: they go through its «Preflight» and «Run» instead of Steps 1, 3 and 4 of the browser.

What this process sets for the engine:

- **Process:** `test-dev`; the run folder is `DD-MM-YYYY-dev-test-<slug>`. Slug: QA pass of `/run-tasks` → `<goal-summary>`; ad-hoc → `<short-summary>`.
- **A check** is a step of the scenario; **the scope** is the task or the plan under test.
- **App code:** may be read — the scenario and the selectors rely on it.
- **Data:** by the engine's «Safety on a real backend».
- **A failed check:** Step 5 of this skill.

## Mode

In the QA pass only the steps left for the real page after Step 2.1 are counted here, not the whole `qa.md`. HTTP steps are not counted at all: this thread always runs them itself, in both modes. They have no screenshots, and a script returns a few lines.

- **In thread** — the scenario holds one scenario (one `###` block of `qa.md`, or an ad-hoc scenario without groups): Steps 1–6 as written; this thread runs every script and reviews every screenshot.
- **Runner** — two or more scenarios: Steps 1–3, 5 and 6 stay in this thread, and Step 4 goes by «Runner Mode» — one `qa-runner` subagent per unit, one at a time. The screenshots, scripts and snapshots of a unit stay in its runner's context, and this thread keeps a short summary per unit, so a big plan does not fill this context.

---

## Step 1: Preflight

Engine, «Preflight». One difference in the QA pass: the e2e tests do not need the Playwright MCP. Without it Step 2.1 and the HTTP steps still run, and every step meant for the real page becomes ⚠️ with the reason; the output says first that the real page was not checked.

## Step 2: Scenario

The scenario uses the one format shared by `## Testing`, `qa.md` and this skill:

```markdown
Передумови: сторінка, роль / акаунт, потрібні дані.

1. **Назва кроку**: що зробити. Очікується: що має бути видно.
2. ...

Крайні випадки:
- ...
```

- QA pass of `/run-tasks` — take the scenario as given and sort its steps by what proves them:
  - **by a test** — the instructions of the task name the test that covers the step. Its status comes from Step 2.1;
  - **on the real page** — the points of «Перевірити на реальній сторінці» of the tasks, and every step without a test. They are the scenario of Steps 3 and 4; add the `Test Setup` of their tasks (passed by the caller, or from `tasks.md`) to the prerequisites. A point that is not a step of `qa.md` yet joins the scenario it belongs to;
  - **on the running API** — a step without a test that is a request, or that checks what no page shows. A step held by a green api test is not sent again: the test went through the same HTTP, guards and database. One successful request per new endpoint is still sent, because only the running app shows that it starts with the real configuration.

  A channel that the caller switched off → its steps are ⚠️ with that reason.

  Nothing is left for the real page → Steps 3 and 4 are skipped, and the report says so. A plan without tests (`Tests: none`) → every step goes to the real page.
- Ad-hoc — write the scenario first, in this format, into the «Сценарій» section of `report.md` (in runner mode — of `parts/_head.md`, see «Runner Mode», «Documents»). Every step relies on behaviour you saw in the code; cover the edge cases of the change (empty state on first visit, errors, validation, roles, direct URL), not only the happy path.
- If the scenario itself is wrong (the code follows the requirements, the step does not) — correct the scenario (and the `## Testing` subsection it came from) instead of the code, and name it in the report.

## Step 2.1: Automated Tests

Only in the QA pass of a plan that has e2e tests, with `Browser: yes`. The unit and api tests were already run by the caller: their result goes to the header of the report, and a step held by a green api test is ✅ by it, without a screenshot.

1. **Run the whole e2e set once** — `<pm> run test:e2e`, with the full output, in the background when it is long. It uses the dev server of the preflight. The set includes the tests of earlier plans: they show what this plan broke.
2. **Copy the screenshots right away**, before any other run: Playwright empties `test-results/` at every start, even for a single spec.
   ```bash
   mkdir -p .project-meta/qa/<run>/screens/e2e && cp -r test-results/screens/. .project-meta/qa/<run>/screens/e2e/
   ```
3. **Review every screenshot of the specs this plan added or changed** — open it with `Read`. A green test says that the elements are there, not that they look right:
   - the state matches the name of the file, and there is no loader or half-open modal;
   - nothing overlaps, sticks out or is cut off; fonts, icons and images are loaded; spacing and alignment are even;
   - for `visual` / `mixed` tasks — a comparison with the design material of the task: list every visible difference. It is a visual comparison, not a pixel diff, and the text inside mocked data is not a difference.

   Of the other specs open the screenshots of the pages whose shared components or styles this plan changed.

   Up to ~15 screenshots are reviewed in this thread; more — by review units («Runner Mode»).
4. **Statuses.** A step is ✅ when its test is green and its screenshot looks right. A step held only by a unit test is ✅ by that test, without a screenshot. A red test or a broken layout is ❌ → Step 5. Besides the usual causes a red test can be outdated: a later task of the plan changed the behaviour on purpose. Then the test is updated and named in the report.
5. **After fixes** re-run the specs they touch, and after the last fix the whole set once more, then copy the screenshots again.

A set that did not run (no Chromium, no dev server) is a blocker: say it first in the output. Its steps are not ✅.

## Step 3: Log In

Engine, «Log In». In runner mode, log in every account the run needs here and save its session to `.auth/`: a runner cannot ask the user for a code.

## Step 4: Run

Engine, «Run»: one script file per scenario on the runtime, statuses from `expect` and from the screenshots, findings outside the task's scope into `findings.md` right away. Responsive steps when the task has responsive requirements. In runner mode — «Runner Mode» below.

In the QA pass these are only the real-page steps, and the question is what the backend really does: read the actual response of the endpoint (`page.waitForResponse` in the script, or `browser_network_requests`) and write it into «Фактично» — the format of the field, the body after the action. If it differs from the mock of the e2e test, the step is ❌ with this cause: the test was green on an answer the backend does not give. The fix covers the type, the mock and the code that reads the field. Design comparison (engine, «Run», item 9) is needed here only for a screen that has no e2e screenshot.

HTTP steps go by `http.md`, «Run»: one script per scenario, before the browser steps — a page that stands on a broken endpoint fails for a reason already known.

## Step 5: Failures

For every ❌, after the repeat from the engine's «A Failed Check»:

1. Find where the problem is born and name the cause: the code under test, a pre-existing bug outside it, the backend, test data, the environment, or a wrong scenario. In runner mode the ❌ comes from a runner's summary: open its fail screenshot and the code at the cause it named, and confirm the cause yourself before any fix; a re-run is a new runner for the unit («Runner Mode»).
2. **Code under test, the fix is clear and inside the task's scope** (a backend written by this plan is code under test too; a fix that needs a new migration or changes the contract is not clear, it goes to item 4) → fix it, cover it with a test by the `write-tests` skill when a test can show the bug, run `format`, `check-errors` (full output) and the unit tests, re-run the specs of the changed code and the scripts of the failed scenario and of the scenarios that touch the same code, record the run in «Історія прогонів». After 3 unsuccessful fix attempts for the same failure — stop and ask.
3. **The cause is in the half of the project that is not ours** (the project `CLAUDE.md` says that we work only on the frontend or only on the backend, or the code is not in this repo) → it is not fixed, and the user is not asked whether to fix it. The step stays ❌ and goes to `issues.md` with the cause and the evidence; «Рішення юзера: не питав — чужий бекенд» (or «чужий фронтенд»). Only a question about our own half goes to item 4: adapt the page to the real answer, change the expectation.
4. **Anything else** (pre-existing bug, unclear expectation, scope change) → ask via AskUserQuestion: what you saw, the cause with evidence, the options (fix now / leave as a known issue / change the expectation). Record the answer where the caller keeps decisions (for `/run-tasks` — `Decisions` of the broken task in `tasks.md`). A step that stays ❌ after the answer goes to `issues.md` with its cause and the user's answer, whatever the cause — a failed step of the scenario is never moved to `findings.md`.
5. Stop the dev server by the engine's «Stop the Dev Server» once the run (with its fixes) is finished.

## Step 6: Documents and PDF

1. Bring `report.md` to its final state by the template below (in runner mode — «Runner Mode», «Documents»).
2. **`issues.md`** — engine, «issues.md»: one entry per step that is still ❌ after Step 5. Every step passes → no `issues.md`; delete the one left by a previous run together with `issues.pdf`.
3. **`findings.md`** — engine, «findings.md»: it already holds what you wrote during the run. Nothing was found outside the scope → there is no file, and none is created now.
4. **PDF** — engine, «PDF».

---

## Runner Mode

Every runner works through the session's one Playwright MCP — one browser, one tab. So **only one runner works at a time**: the next one starts only after the notification that the previous one finished, and this thread does not touch the browser while a runner works. Two runners at once would click in the same tab.

**Units.** One unit is one scenario of the file, ID `sNN` by its number (`s01`, `s02`). Neighbouring scenarios of up to ~4 steps each may share a unit of up to ~12 steps: the unit takes the ID of its first scenario, and each scenario keeps its own prefix. Steps are numbered `<scenario>.<step>` (`3.2`). Screenshots are `screens/sNN-MM-<slug>.png` (the runtime's `prefix: 'sNN-'`), scripts `scripts/sNN-<slug>.js`, the scenario's part of «Кроки» `parts/sNN.md`.

**Review units** (QA pass, more than ~15 e2e screenshots). One unit is the screenshots of one or several neighbouring specs, up to ~15 images, ID `eNN`. The runner opens them, compares them with the design and returns the usual summary; its part of the report is `parts/eNN.md`. A review unit does not touch the browser, so these units may run in parallel with each other and next to one browser unit. Brief: the project root, the run folder, the unit's ID, «перегляд скріншотів e2e, без браузера», the paths of the images, and for each image the step of `qa.md` it proves with its expectation, plus the design material of the task.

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
  `cd .project-meta/qa/<run> && cat parts/_head.md $(ls parts/e*.md parts/s*.md 2>/dev/null) parts/_tail.md > report.md && rm parts/_head.md parts/_tail.md`
  In the QA pass the steps held by tests that no review unit covered go to the end of `parts/_head.md`.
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
**Автотести:** unit 48 із 48 · api 31 із 31 · e2e 23 із 23 · переглянуто скріншотів: 19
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

In the QA pass every step gets one more line after «Фактично» that says what proves it, and a step held by an e2e test takes the screenshot of that test:

```markdown
### 1. Порожній список ✅
Дія: відкрити `/items`, коли items ще немає.
Очікується: текст "No items yet".
Фактично: як очікується.
Перевірено: e2e `e2e/items.spec.ts`, відповіді API підмінені
![01](screens/e2e/items/02-empty.png)

### 2. Власник у таблиці ✅
Дія: відкрити `/items`.
Очікується: у колонці Owner імʼя людини.
Фактично: бекенд віддає повне імʼя, "Anna Koval".
Перевірено: реальна сторінка
![02](screens/02-owner.png)
```

A step held by an api test says «Перевірено: api `test/items.e2e-spec.ts`, реальна тестова база» and has no picture. A step checked by a request carries the lines «Запит» and «Відповідь» instead of a screenshot (`http.md`, «In the Documents»), also in an ad-hoc run.

The line «Автотести» of the header is only for a QA pass that ran tests; it names only the kinds that ran. Omit empty sections. In runner mode the steps are numbered `<scenario>.<step>` (`### 3.2 Пошук ❌`, `![3.2](screens/s03-02-search.png)`), and issues.md names them the same way («У звіті: крок 3.2»).

## Output to the Caller

Close the skill with a short block in Ukrainian that the caller puts into its final report as is:

```
QA dev-test: ✅ 7 · ❌ 0 · ⚠️ 2 — .project-meta/qa/<run>/report.md
Режим: <в потоці | runner — N юнітів, M перепрогонів>
Автотести: <e2e — N із N пройшли; переглянуто M скріншотів, дизайн і стилі: в порядку | що не так | не запустились — причина>
Реальна сторінка: <N кроків: що показав бекенд, коротко | не знадобилась, усе покрито тестами>
API: <N запитів: що показали, коротко | не перевірялось — причина>
Не проходить: <N — .project-meta/qa/<run>/issues.md, коротко по кожній | "проблем немає, issues.md не створено">
Виправлено під час тесту: <коротко, або "нічого">
Чекає рішення: <❌, які лишились, або "нічого">
Перевір сам: <⚠️ кроки>
Знахідки поза скоупом: <N — .project-meta/qa/<run>/findings.md, коротко по кожній | "немає, findings.md не створено">
Створені акаунти: <ID або "нових немає">
Dev-сервер: <запускав і зупинив | вже працював>
PDF: <report.pdf, issues.pdf, findings.pdf (ті, що створені) — скріншоти містять реальні дані стенду (email тестових акаунтів), перед пересиланням назовні переглянь | не створено — причина>
```

The lines «Автотести» and «Реальна сторінка» are only for the QA pass of `/run-tasks`, and with `Browser: no` they are left out there too. The line «API» is only for a run whose scenario has HTTP steps.

If the test did not run (no MCP, the dev server did not start, a login the user could not provide) — the block says exactly that, and the caller must not describe the change as tested. When only a part of the QA pass ran — the tests, the real page or the requests to the API — the block names the part that did not.

## Rules

The engine's «Common Rules», plus:

1. **Never run on your own initiative** — only from `/run-tasks` or on the user's explicit request.
2. **Fix only the code under test and only when the cause is named**; everything else is a question to the user, except the half of the project that is not ours: that is only recorded.
3. **`issues.md` shows what still fails** — a step fixed during the run is not in it; no ❌ left → no file.
4. **Not the independent QA** — this process trusts the implementer's scenario. Checking tasks against their task text is `test-independent`; a walk through the site without tasks is `test-sanity`.
5. **Runner mode: one browser runner at a time** — they all work in the session's one browser; the next starts only after the previous one's notification, and this thread does not touch the browser in between. Only review units, which do not use the browser, may run in parallel.
6. **QA pass: the tests first, the real page only for what they do not show** — a step held by a green test and a reviewed screenshot is not repeated in the browser. A green test on mocked answers is never described as checked with the backend.
