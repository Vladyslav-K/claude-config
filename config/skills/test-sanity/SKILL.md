---
name: test-sanity
description: Sanity check of the running site with NO tasks behind it and WITHOUT fixes — walks through the whole site, one section or one page in a real browser through the Playwright MCP and checks that everything works — pages open, navigation, tabs, filters, search, pagination and modals respond, there are no error screens, failed requests, console errors, garbage in the data or broken layout. For an API without a page it walks through the endpoints of the swagger with real HTTP requests instead. By default it changes no data; it creates, edits and deletes test entities only when the user asks for a deep check. Saves into .project-meta/qa/<run>/ report.md (every page), issues.md (only what does not work; not created when everything works), findings.md (observations and things outside the requested scope; not created when there are none) and a PDF copy of each. Use only when the user asks to look over the site or a page in general, with no task or change to verify — «зроби sanity check», «пройдись по сайту», «перевір, що все працює», «sanity сторінки /team», «sanity API», «smoke-тест». NOT for testing a change you just made or a /run-tasks plan (that is test-dev) and NOT for checking done tasks against their requirements (that is test-independent). Never run it on your own initiative.
---

# QA Sanity

## Additional context
$ARGUMENTS

Arguments from the user: the scope (the whole site, a section, one or several pages, a flow), and optionally the depth («з формами», «глибокий»), roles and viewports.

## Purpose

Walk through the app the way a QA engineer does on a fresh build: open every page, touch everything that can be touched safely, and write down what is broken. There are no tasks and no requirements here — the only question is whether the app works: nothing crashes, nothing hangs, no request fails, nothing looks broken.

This is one of three QA processes:

| Skill | What is checked | Expectations come from | On a failure |
|-------|-----------------|------------------------|--------------|
| `test-dev` | the change or plan that was just finished | the implementer's scenario: `## Testing`, `qa.md`, the code | fixes the code under test, re-runs |
| `test-independent` | tasks from `done/` | only the task text, AC and designs | records, never fixes |
| `test-sanity` (this one) | the site or a page, no tasks | general "it works" | records, never fixes |

If the user names tasks, a date of done tasks, or a change that was just made, stop and use the matching skill instead. This skill never reads the task board.

## Before You Start

Read `<skill dir>/../test-shared/engine.md` in full (`<skill dir>` — the base directory of this skill) before the first step. It holds the mechanics shared by the three QA skills: the files of a run, preflight, login, the Playwright script, the formats of `issues.md` and `findings.md`, the PDF step and `accounts.md`. The steps below name the engine section they use and add only what is specific to this process.

What this process sets for the engine:

- **Process:** `test-sanity`; the run folder is `DD-MM-YYYY-sanity-<slug>`. Slug: `site` for the whole site, otherwise the section or page (`team-page`, `settings`).
- **A check** is a page in one role (with everything that was exercised on it); **the scope** is the pages the user asked for.
- **App code:** may be read for the page map and the loader selectors only. The code never decides a status: "the code does it on purpose" does not turn a problem into a pass.
- **Data:** stricter than the engine — by default the run changes nothing (Step 2).
- **A failed check:** recorded, never fixed (Step 6).

---

## A Walk Through an API

The scope is an API when the user names it («sanity API», an endpoint, a module of the backend) or when the project has no frontend or its `CLAUDE.md` says that we work only on the backend. A walk through a site does not add it: its pages already call the API. Read `<skill dir>/../test-shared/http.md`; the steps below stay, with these differences:

- **Map** — every operation of the swagger the running API publishes, or of the controllers when there is none, with the roles that may call it. A path parameter gets a real ID from the list endpoint. The map goes into «Карта» with `GET /api/items` in the column of the page.
- **Depth.** By default the scripts run with `readonly: true`: only GET requests. The other methods are listed in «Не перевірялось», with one exception — a protected one is called once without a session, where 401 is the only right answer; the script for these runs without `readonly`. The protection may turn out to be missing, so the request must be harmless even then: an ID that does not exist in the path, or an empty body that has required fields. An operation with neither (`POST /sync`) and a public one are not called. Deep, when the user asked: create, read, change and delete the run's own entity.
- **What is checked** instead of Step 4: the expected status and no 5xx; the body has the fields and the types the swagger promises, without secrets (`password`, `hash`, `token`); a protected endpoint answers 401 without a session, and a role without the right gets 403; a list respects `limit` and answers an unknown filter without a 500; an unknown ID gives 404; an unknown path gives 404 and not a page of an error with a stack; an answer slower than about 1 s is an `спостереження`.
- **A check block** carries «Запит» and «Відповідь» instead of a screenshot. A field that the swagger promises and the answer lacks is a problem; a field that is only undocumented is an `спостереження`.

---

## Step 1: Scope and Page Map

1. **Scope** from the request: the whole site, a section, the named pages, or a flow. A request without a scope («зроби sanity check») means the whole site.
2. **Roles:** the ones the user named; otherwise every account of «Базові» in `accounts.md`, each role over the pages it can reach. **Viewport:** 1440×900; mobile (390×844) and tablet (768×1024) only when the user asks.
3. **Map.** List the pages of the scope from two sides and merge them: the routes in the code (file-system routes, the router config) and the navigation each role actually sees in the app (menus, tabs, links). A dynamic route gets a real ID from a list in the app (the first row). A page that is in the code and cannot be reached from the navigation is still opened by its URL, and that fact is noted in the map.
4. For one page or section the map is that page with everything reachable on it: its tabs, sub-routes, modals and drawers.
5. Left out of the map, each with the reason in «Не перевірялось»: external links, pages that hold only irreversible actions (payment, account deletion), and logout until the very end.
6. **A big map.** More than about 40 page-and-role pairs → show the size and ask via AskUserQuestion what to cover: everything, the named sections, or one main role.
7. Write the map into «Карта» of `report.md` before the run.

## Step 2: Depth

**Default — no data changes.** The run reads and clicks, and saves nothing:

- Allowed: navigation, tabs, accordions, dropdowns, filters, sorting, search, pagination, opening a row or a card, opening and closing a modal or drawer (Cancel, the close button, Esc), typing into a form to see its validation and leaving without saving, reload, back and forward.
- Not activated: anything whose label means saving or sending — Save, Create, Add, Submit, Delete, Remove, Send, Invite, Pay, Confirm, Approve, Publish, Import, Upload — and a switch or inline field that saves at once. Open its dialog, check that it renders, close it with Cancel. An empty form is submitted to see the validation only when it has required fields, so nothing can be sent.
- **Guard.** Every script also collects each request with a method other than GET. After the script, look through them: a request that changed data on the server (anything except login, session refresh, search or filter queries sent by POST, GraphQL queries, analytics) means the rule was broken — stop, write what was changed into `report.md` and, for a created entity, into `accounts.md`, and put it first in the output.

**Deep — only when the user asked** («з формами», «глибокий», «з CRUD», a named flow): for every feature with a form, create a test entity → see it in the list → edit it → delete it. The engine's «Safety on a real backend» applies: edit and delete only what this run created, record everything in `accounts.md` right away, payments and outgoing emails or invites to real people only with the user's ok.

## Step 3: Preflight and Log In

Engine, «Preflight» and «Log In». The warm-up takes the paths of the map.

## Step 4: What Is Checked on Every Page

1. **It opens.** No error screen (an error boundary, a 404 or 500 for a page from the navigation, a blank screen), the loader ends, the role is not thrown to the login page or to another page it did not ask for.
2. **Content.** The main blocks are rendered. No `undefined`, `null`, `NaN`, `[object Object]`, `Invalid Date`, raw translation keys or template placeholders in the text. Images are loaded. An empty list shows an empty state, not a hole.
3. **Console and network.** No uncaught exception, no console error, no failed request and no 4xx/5xx among the page's own requests. Messages of the dev tooling itself (hot reload, devtools hints) are not problems.
4. **Layout.** No horizontal scroll at the viewport, nothing overlaps, nothing is cut off or runs out of its block — checked on the screenshot.
5. **Interactions** allowed by the depth: every navigation link leads where its label says; every tab, filter, sort, search and pagination control responds and the content changes accordingly; modals and drawers open and close; a form shows its validation.
6. **Navigation behaviour.** The page opens by its direct URL, survives a reload, and back / forward return to the same state.
7. **Site-wide, once per run of the whole site:** an unknown URL shows the app's 404 page; a protected page without a session leads to the login; logout works (last step of a role).

## Step 5: Run

Engine, «Run». One script per group of pages (a section, a role); a step is a page state worth a screenshot — the page after load, each tab, an open modal, the result of a filter. Pages are independent checks: a failed page does not stop the script (`continueOnError: true`).

Every script sets `track: ['requestfailed', 'mutations']`, so the runtime also returns:

- uncaught exceptions — collected always;
- failed requests, without the ones a navigation aborted (`ERR_ABORTED`);
- requests with a method other than GET (method and URL) — for the guard of Step 2;

and `read` of every page returns whether the document is wider than the viewport, the images with `naturalWidth === 0`, and the garbage strings of Step 4, item 2 found in the visible text.

Status of a page: ✅ — everything of Step 4 that applies was exercised and nothing failed; ❌ — at least one thing failed, each named; ⚠️ — the page or a part of it could not be checked, with the reason (no data, needs a code or an email, only irreversible actions).

## Step 6: Failures

For every problem, after the repeat from the engine's «A Failed Check»:

1. Record it: the screenshot of the broken state, what was done, what is seen, the console error text, the failed request with its URL and status.
2. **Classify — one problem, one document:**
   - something inside the scope does not work (Step 4 failed) → the page is ❌ → `issues.md`;
   - you are not sure it is a defect, because there are no requirements to compare with (an odd text, a questionable empty state, inconsistent formatting, a response slower than about 3 s, a warning) → `findings.md` as `спостереження`; the page stays ✅;
   - noticed outside the requested scope (a run over one page or section) → `findings.md`.
3. **The same problem on many pages** (a shared header, one failing request) is one entry that lists the pages, not a copy per page.
4. «Причина» comes from the evidence: the status and URL, the console text. When the evidence points at a place in the code (a stack trace, a component name), a short look to name `file:line` is allowed; the status never depends on it.
5. **Nothing is fixed and nothing is asked.** The run goes on to the next page.
6. Stop the dev server by the engine's «Stop the Dev Server» once the run is finished.

## Step 7: Documents and PDF

1. Bring `report.md` to its final state by the template below.
2. **`issues.md`** — engine, «issues.md»: one entry per problem of a ❌ page. The lines «Задача» and «Рішення юзера» are left out, «У звіті» names the check (`перевірка 2`), «Очікується» says in plain words what a working page does («фільтр Role лишає в списку тільки вибрану роль»). Everything works → no `issues.md`; delete the one left by a previous run together with `issues.pdf`.
3. **`findings.md`** — engine, «findings.md», with the heading `# Знахідки: <скоуп>`: it already holds what you wrote during the run. Nothing was noticed → there is no file, and none is created now.
4. **PDF** — engine, «PDF».

A site where everything works produces `report.md` and nothing else. Do not look for something to report after the walk is finished, and do not turn a matter of taste into a problem.

---

## report.md

Ukrainian. Written for a reader who does not open the code; UI texts, URLs and role names exactly as in the app. A check block embeds the main screenshot of the page and every screenshot that shows a problem; the other screenshots of the page stay in `screens/`.

```markdown
# Sanity check: <весь сайт | сторінка /team | розділ Settings>
_Дата: DD-MM-YYYY · Прогін N · процес: test-sanity_

**Результат:** ✅ 16 · ❌ 2 · ⚠️ 1 — сторінок 19
**Скоуп:** весь сайт · ролі admin, employee
**Глибина:** без змін даних | зі створенням тестових сутностей
**Середовище:** http://localhost:3000 · API <хост> · 1440×900
**Акаунти:** admin, employee-01

## Карта
| # | Сторінка | Роль | Результат | Примітка |
|---|----------|------|-----------|----------|
| 1 | `/dashboard` | admin | ✅ | |
| 2 | `/team` | admin | ❌ | фільтр Role не працює |
| 3 | `/reports/[id]` | admin | ⚠️ | немає жодного звіту, сторінку не відкрити |

## Перевірки

### 1. `/dashboard` · admin ✅
Перевірено: завантаження, 4 картки статистики, таби «Week» і «Month», посилання «View all», reload, пряма адреса.
Фактично: усе працює, консоль і мережа чисті.
![01](screens/01-dashboard.png)

### 2. `/team` · admin ❌
Перевірено: завантаження, пошук, фільтр «Role», пагінація, модалка «Invite member» (відкрити й закрити).
Фактично: фільтр «Role» → «Admin» не змінює список; запит `GET /api/users?role=admin` повертає 500. Решта працює.
![04](screens/04-team.png)
![06](screens/06-team-role-filter.png)

## Не перевірялось
- Кнопки «Delete», «Send invite», «Save» — прогін без змін даних.
- `/billing/checkout` — лише платіжні дії.

## Консоль і мережа
- <неочікувані помилки консолі, 4xx/5xx з URL і статусом, зі сторінкою; "чисто", якщо нічого>

## Створено під час тесту
- <лише для глибокого прогону: сутності, записані в `accounts.md`>

## Історія прогонів
| Прогін | Дата | Результат | Що змінилось |
|--------|------|-----------|--------------|
| 1 | DD-MM-YYYY | ✅ 16 · ❌ 2 · ⚠️ 1 | — |
```

Omit empty sections.

## Output

Close the skill with this block in Ukrainian as the final text of the turn. What needs the user's attention goes first: data that was changed against the rule, a run that did not happen, then what does not work.

```
Sanity check: ✅ 16 · ❌ 2 · ⚠️ 1 (сторінок 19) — .project-meta/qa/<run>/report.md
Скоуп: <весь сайт | сторінки> · ролі <…> · глибина: <без змін даних | зі створенням тестових сутностей>
Не працює: <N — .project-meta/qa/<run>/issues.md; по рядку на кожну: сторінка → що не так | "усе працює, issues.md не створено">
Не перевірялось: <сторінки й дії з причиною | "немає">
Знахідки: <N — .project-meta/qa/<run>/findings.md, коротко по кожній | "немає, findings.md не створено">
Зміни даних: <"не було" | що створено чи змінено — записано в accounts.md>
Dev-сервер: <запускав і зупинив | вже працював>
PDF: <report.pdf, issues.pdf, findings.pdf (ті, що створені) — скріншоти містять реальні дані стенду, перед пересиланням назовні переглянь | не створено — причина>
```

If the run did not happen (no MCP, the dev server did not start, a login the user could not provide) — the block says exactly that, and the site is not described as checked.

## Rules

The engine's «Common Rules», plus:

1. **Never run on your own initiative** — only on the user's explicit request for a sanity check.
2. **No tasks** — the task board is not read; a request about tasks or a finished change belongs to `test-independent` or `test-dev`.
3. **No data changes by default** — creating, editing and deleting only in a deep run the user asked for, and only on the run's own entities.
4. **Never fix** — every problem is recorded and the walk goes on.
5. **What does not work goes to `issues.md`, what is only doubtful goes to `findings.md`**; a clean site ends with `report.md` alone, and nothing is invented for either document.
6. **The map is written before the run** and every page of it ends with a status or a reason in «Не перевірялось».
