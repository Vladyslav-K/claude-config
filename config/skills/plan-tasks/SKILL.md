---
name: plan-tasks
description: Deep task planning with full codebase research, API analysis, component inventory, and blocker detection, for frontend, backend (NestJS) and fullstack tasks. Plans the tasks from .project-meta/tasks/todo/ so thoroughly that /run-tasks can execute them without asking the user anything. Produces a detailed implementation plan that names the automated tests of every task and always ends with a QA task, which compiles the testing instructions of all done tasks into one qa.md, runs the whole test set, reviews the e2e screenshots and opens the real page, or sends real requests to the API, only for what the tests cannot show.
effort: xhigh
---

# Task Planning

## Additional context from user before start task
$ARGUMENTS

**How to use arguments:**
- `/plan-tasks` — full deep analysis of all tasks in `todo/`
- `/plan-tasks focus only on tasks 1-3` — limit scope
- `/plan-tasks we use REST API at /api/v1, auth is JWT` — provide context
- `/plan-tasks skip API research, backend is not ready yet` — adjust behavior
- Called from `/sort-and-plan` — the arguments carry the list of tasks to plan and the user's answers already given during sorting; record those answers verbatim in `Decisions` and do not ask them again. The endpoints, components and evidence found while sorting are already in this conversation: build on them and research only what is still missing

## Purpose
Read the tasks from `.project-meta/tasks/todo/`, perform **deep codebase research**, and create an implementation plan that gives `/run-tasks` everything it cannot decide alone — the user's decisions, verified facts (existing components, API endpoints, texts, numbers), dependencies, blockers — and says how to tell that each task is done. The steps between the facts and the result are chosen by `/run-tasks`.

The plan is the context `/run-tasks` executes from, and `/run-tasks` does not stop for plan approval. **Every question `/run-tasks` would have to ask the user is a planning defect**: it interrupts the user on every task and slows development down. Resolve everything now — by research or by asking the user once, in this session.

## Task Board

```
.project-meta/tasks/
├── todo/            # Input: tasks ready to be executed
├── blocked/         # Tasks with a blocker (the reason is in the `## Blocked` block at the bottom)
├── waiting/         # The user's postponed tasks — never read or touch
├── done/            # Finished tasks: done/MM-YYYY/DD-MM-YYYY/
├── screenshots/     # Shared design docs and screenshots
├── tasks.md         # Output: detailed task plan
└── status.md        # Output: status tracking
```

## Input

**Tasks:** every entry in `.project-meta/tasks/todo/` (except `todo/screenshots/`, if present — it is a design folder). An entry is either:
- a `.md` file — the task description, or
- a task folder — read **every** file inside it (descriptions, notes, design docs, screenshots, any other material): the user put it there for a reason.

Only `todo/` is planned. Never read `waiting/` or `done/`; `blocked/` is not planned (sorting it is the job of `/sort-and-plan`).

**Design docs/screenshots:** the task folder itself, `todo/screenshots/` if present, and the shared `.project-meta/tasks/screenshots/`.

**Matching rules for shared screenshot folders (screenshots -> tasks):**
- Task "user-profile" matches:
  - `screenshots/user-profile/` folder (all files inside)
  - `screenshots/user-profile.png`, `screenshots/user-profile-*.png`
  - `screenshots/user-profile*__design.md`
- Folder contents override file name matching
- One file can relate to multiple tasks
- Files inside a task folder always belong to that task

## Output

```
.project-meta/tasks/
├── tasks.md          # Detailed task plan
└── status.md         # Status tracking
```

## Language

The content of tasks.md and status.md is written in **Ukrainian**: task titles, `What`, done-when points, approach, notes, blockers, decisions, summary. The structural labels from the templates below (`What`, `Source`, `Deps`, `Type`, section headings like `Existing Code to Reuse`, table headers) stay exactly as in the templates — `/run-tasks` parses them. Code identifiers, file paths, endpoints, package names and commit messages stay in English. The `## Blocked` block and the chat summary (step 11) are in Ukrainian as well.

---

## Execution Steps

### 0. Check for an Existing Plan

If `.project-meta/tasks/tasks.md` or `status.md` already exists, read both, then ask the user via AskUserQuestion before doing anything else:

- **Add new tasks only** — keep existing tasks, their statuses and decisions untouched; plan only the `todo/` entries that are not yet listed in `Sources`, append them with the next free IDs. The `QA` task stays the last entry: move its entry and its status.md row below the new tasks (add it if the plan has none, see step 8).
- **Re-plan from scratch** — overwrite both files; all statuses reset to `pending`.
- **Stop** — leave the files as they are.

Never overwrite an existing plan silently — status.md holds the user's progress. If `/sort-and-plan` already asked this question, its answer is in the arguments — apply it without asking again.

### 1. Read ALL Tasks
Read every entry of `todo/` fully — every `.md` file and every file inside task folders. Understand the full scope.

**Batch size.** One plan holds up to 8 unfinished tasks (6-8 is the target; the `QA` task does not count, and with "Add new tasks only" the unfinished tasks already in the plan do). Tasks further down a long plan rely on code that the earlier ones have not written yet, so their details go stale before they are run. If `todo/` gives more:
- take the first 6-8 tasks by dependencies and priority; when the arguments or the user name the tasks, plan exactly those, whatever their number;
- an entry is planned whole: never split one `todo/` entry between plans, because `/run-tasks` moves it to `done/` with its last planned task. A single entry that gives more than 8 tasks is planned whole;
- list the entries left out in the `Later` line of the tasks.md header and in the summary. They stay in `todo/` and are planned after this plan is finished, against the real code.

### 2. Read Designs and Screenshots
Collect the design material per task (task folder + matched files from the shared screenshot folders).
- Design docs (`*__design.md`) — **read fully**, extract every UI element, field, action, state, text.
- Screenshots of `visual` / `mixed` tasks — **look at them now**: texts, states, elements and assets that the design shows but the task text does not mention are exactly what turns into questions during execution. Note every static text, every state, every icon/image/font.

### 3. Codebase Research

Use `helper` agents and direct reads to research the project:

#### 3a. Project Structure
- Identify framework, key directories, routing patterns
- Find package.json / config files — understand available libraries
- Identify state management, styling approach, API layer patterns
- **Which sides are ours.** The project `CLAUDE.md` decides first: it says that we work only on the frontend or only on the backend → the other side is not ours, even when its code lies in this repo. No task is planned in it, and the user is never asked whether to fix or extend it (global CLAUDE.md, «Межі змін», «Чия це половина»). The part of a `todo/` entry that belongs to the other side is left out of the plan and named in the summary; the `Shared` block of the header says which side we work on. Only when the project `CLAUDE.md` is silent, look for a frontend and for a server (`@nestjs/core`, another server framework, API routes) in the whole repo, a monorepo included: a side is ours when its code is in this repo, or in another folder the user named that is reachable from this session. Everything below that says "missing API" depends on this answer: an endpoint missing from our own backend is work for the plan, an endpoint missing from somebody else's is a blocker

At least one task adds or changes server code → read `<skill dir>/references/backend.md` now (`<skill dir>` — the base directory of this skill): it adds the backend points to steps 3, 5 and 8.

#### 3b. Existing Components Inventory
For each task that involves UI:
- Search for existing components that can be reused (forms, tables, modals, buttons, layouts)
- Read their API — props, variants, slots
- Note exact import paths
- Identify shared layouts, wrappers, providers that new pages must use
- Check that every icon/image/font from the design exists in the project

#### 3c. API Research
- Search for existing API services, hooks, types in the codebase
- Find API base URL configuration, auth headers setup
- If a swagger/openapi spec exists (`.project-meta/swagger/swagger.json` first) — check every endpoint and field the task needs with the `sync-swagger` scripts (`list-spec.py`, `show-endpoint.py`, `show-schema.py` in `~/.claude/skills/sync-swagger/scripts/`) instead of opening the large file directly
- Map which endpoints already exist vs which are needed; map every field the UI shows or sends to a concrete API field
- A backend that is ours: the contract is its code — controllers, DTOs, schemas — and the swagger it generates. The snapshot in `.project-meta/swagger/` may be older than the code; the code wins
- If NO API docs and tasks require API, and the backend is not ours — add a question to the batch (step 6): "What are the API endpoints for these tasks? Or should I plan with mock data?"
- **NEVER invent** endpoint URLs, field names, or response structures

#### 3d. Patterns and Conventions
- Find 2-3 similar existing pages/features as reference
- Note the patterns: how pages are structured, how forms are built, how tables work
- Identify validation patterns, error handling, loading/empty states, toasts, confirmations
- Check i18n setup and existing translations structure

#### 3e. Tests, Browser Run and Test Accounts
Every task that changes logic gets automated tests while it is executed, by the rules of the `write-tests` skill: hooks, helpers, stores and services — unit; pages and UI flows — e2e on mocked API responses; endpoints — api on a real test database. Read that skill's Steps 1-3 before planning the tests.

Set the `Browser` line of the tasks.md header first:
- `yes` — the default. At the end of the plan the `QA` task of `/run-tasks` goes through the `test-dev` skill once: the whole e2e set, a review of its screenshots, and the real page for the steps the tests do not cover, using each task's `Test Setup`.
- `no` — the project `CLAUDE.md` or the arguments rule out browser runs, or no task of the plan touches a page. No e2e is written; the `QA` task runs the other tests and compiles `qa.md`, and the `Test Setup` of a task describes the data and accounts for the user's manual check.

A plan with `backend` or `fullstack` tasks also gets the `Api` line; other plans leave it out:
- `yes` — the default. The `QA` task sends real requests to the running API for the steps the tests do not cover.
- `no` — the API cannot be started in this environment, or the project `CLAUDE.md` or the arguments rule it out.

Then the `Tests` line — the kinds of tests this plan writes, only those its tasks need:
- `unit` — logic of either side;
- `e2e` — pages; not with `Browser: no` and not when the user declined e2e for this project;
- `api` — endpoints; needs a test database (`references/backend.md` of the `write-tests` skill);
- `none` — the user declined the test tooling, or the project has nothing to run tests with and is neither a web frontend nor a Node backend.

A frontend plan usually has `unit, e2e`, a backend plan `unit, api`, a fullstack one all three.

Find out what the project already has: the runner, `playwright.config.*`, the `test` and `test:e2e` scripts, where tests lie, helpers and fixtures. A web project without the tooling, whose `CLAUDE.md` holds no refusal → a question for step 6: set up unit and e2e, only unit, or no tests, with the packages named (`write-tests`, «Set Up the Tooling»). A backend without a test database → the same kind of question, with the options from `references/backend.md` of `write-tests`, «The Test Database». Agreed → the plan starts with the tooling task (step 8). Declined → write the refusal into the project `CLAUDE.md` as one line with the date, so that no later plan asks again.

Read `.project-meta/qa/accounts.md` if it exists: which account IDs and roles are available, and the email template for new accounts. Use only IDs and roles in the plan — credentials never leave that file.

### 4. Blocker Analysis

For EACH task, check:
- **Missing API:** endpoints or fields not found and not documented -> BLOCKER when the backend is not ours; ours -> a `backend` task of this plan; ours, but the `todo/` entry does not ask for backend work -> a question for step 6 whether to add it. For a backend that is not ours this question is never asked
- **Missing components:** UI requires components that don't exist and aren't in the design system -> NOTE (the plan says which component to create or extend)
- **Missing designs:** task references screens that have no screenshot/design doc -> BLOCKER
- **Missing assets:** icons, images or fonts from the design are not in the project -> question for step 6
- **Unclear requirements:** ambiguous descriptions with multiple interpretations -> question for step 6
- **Technical blockers:** missing dependencies, incompatible library versions, unimplemented auth -> BLOCKER
- **Missing translations:** i18n keys needed but translation files not set up -> NOTE

### 5. Execution Dry Run

For EACH task, walk through the implementation as if you were coding it right now — file by file, step by step — and at every step ask: "what would I have to decide here, and do I know the answer?" Typical decision points:

- **Texts** — headings, labels, placeholders, button texts, empty-state texts, toasts, confirmation dialogs, error messages
- **States** — loading, empty (first visit, no data yet), error, disabled, partial data, long values and overflow
- **Data** — which endpoint feeds which element, field-to-UI mapping, formatting (dates, money, numbers), fields the design shows but the API lacks, server-side vs client-side pagination/sorting/filtering/search
- **Behavior** — what happens after submit / delete / cancel: where it redirects, which toast, whether the modal closes, which queries are invalidated; which actions need confirmation
- **Validation** — rules per field, where messages appear, how server errors map to fields
- **Access** — which roles see the feature and what the others see
- **Components** — which existing component and variant; which one to extend when a variant is missing
- **Assets** — every icon/image/font from the design, with its path in the project
- **Scope edges** — breakpoints, i18n keys, what is explicitly out of scope
- **Fit** — whether every new label, hint, icon and control fits its container on the smallest supported screen. Measure or calculate the width now and choose a text that fits; a text given verbatim in the task or design that does not fit is a question
- **Numbers** — formulas, prices, limits, probabilities, thresholds: calculate them on real data or with a short script in `/tmp`, and check that the targets of the task can be met together. Write the checked result, not an untested formula
- **Existing checks** — which existing tests, type checks and snapshots hold data or behaviour this task changes (lists, counters, texts, types). Search the tests for the names the task touches and write down each check and its new expectation. Updating an expectation that the task directly changes is a fact for the plan, not a question; weakening, skipping or removing a check is a question
- **Earlier tasks** — what the tasks before this one in the plan change in the code it relies on. Describe the task against the state after them, not against today's code
- **Contradictions** — what does not match between the task text, the design, the API, the code and the other tasks. Two sources that disagree are never reconciled silently: the source order in `CLAUDE.md` settles it and the summary names it, or it is a question
- **Automated tests** — which behaviour of the task a test holds and of which kind; for e2e, which endpoints are mocked and with which cases (filled, empty, refused by the server, another role). A task without logic (a text, a colour) says that it needs no tests. If the page loads its data on the server, a mock in the browser does not see it: find the way now (`write-tests`, «Data loaded on the server»)
- **Real page** — what the contract leaves open and a mock can only guess: the format of a field, the response after an action, the shape of an error. An answer that a document or the user can give is found now; what only the live backend shows goes to `Real page` of the task
- **Real-page setup** — for those checks: which accounts (IDs from `accounts.md`) the test logs in with and whether every needed role is covered; which data must exist and which the test creates itself (created accounts and entities are recorded in `accounts.md`); which destructive or outward-facing actions (delete, invites, emails) the test may perform on the real backend; what cannot be checked in the browser (emails, third-party services)

Resolve each decision point with the first source that answers it:
1. the task text or design — write the answer into the plan as a fact (texts verbatim);
2. an existing project precedent — write the fact with the file path;
3. the API/swagger — write the exact endpoint and field;
4. otherwise — it becomes a question for step 6.

The plan contains decisions, not investigations: "check whether the API supports bulk delete" is not a plan item — check it now and write the result. A task is ready for the plan only when its dry run leaves **zero open points**.

### 6. Ask the User Once

Collect everything that needs the user's input from steps 3-5 (missing API, unclear requirements, missing designs or assets, conflicts with existing code, missing test tooling, missing test accounts or unclear limits for the real-page checks, open dry-run points) into one list. Do not ask anything mid-research.

Ask all collected questions via AskUserQuestion (up to 4 questions per call; if there are more, group them by task and use consecutive calls — more questions now is the intended trade-off for no questions during execution). Every question is self-contained: state the task, the problem and the consequences of each option, because the user does not see your research. Do not re-ask what the arguments or the task's existing `Decisions` already answer.

Record every answer **verbatim** in the task's `Decisions` section of tasks.md. If an answer opens a new decision point — resolve it or ask a follow-up before writing the plan.

If there is nothing to ask — skip this step.

### 7. Move Tasks That Stay Blocked

If a task still has a BLOCKER after step 6 (the user cannot provide the missing piece now), it does not go into the plan:
1. Move its `todo/` entry (file or whole task folder) to `blocked/` with `mv -n`; if the target name is taken — stop and ask the user instead of overwriting.
2. Append the `## Blocked` block to the bottom of the task's `.md` file (for a task folder — its main description file). Do not change anything above it:

```markdown
## Blocked
_Оновлено: DD-MM-YYYY_
- Причина: що саме відсутнє або незрозуміле, конкретно (ендпоінт, поле, дизайн, рішення)
- Перевірено: де шукав (swagger, файли коду, дизайн)
- Для розблокування: що має зʼявитись або що має вирішити юзер
```

If the file already has a `## Blocked` block — replace it with the new one instead of adding a second one.

### 8. Build Detailed Task Plan

For EACH ready task, compile:

1. **What** — clear description of what needs to be built (from source + your research)
2. **Source** — the `todo/` entry the task comes from (file or folder path relative to `.project-meta/tasks/`); `/run-tasks` moves it to `done/` when the task is finished. One entry may produce several tasks, and several entries may form one task (list all of them)
3. **Dependencies** — which tasks must be completed first and why
4. **Type** — visual / code / mixed for the frontend, backend for server code, fullstack for one small task that touches both sides (an entry that needs an endpoint and a page is usually split: `references/backend.md`, «Splitting a Fullstack Entry»)
5. **Design refs** — matched screenshots and design docs
6. **Existing code to reuse** — specific components with import paths, existing hooks/services, utility functions
7. **Reference implementations** — similar existing pages/features to follow as patterns (with file paths)
8. **API endpoints** — exact endpoints needed (from swagger/existing code/user input), request/response structure, field mapping. A backend task holds the full contract of what it creates, every refusal included, and a `Data` section with the schema change
9. **New code to create** — list of new files with purpose:
   - New pages/routes
   - New components (if existing ones don't cover it)
   - New API services/hooks
   - New types/interfaces
10. **Done when** — the list `/run-tasks` checks the finished task against. Each point is an observable result or a command that passes, and together they cover every requirement of the source, including the edge cases of the dry run
11. **Approach** — only what `/run-tasks` cannot derive from the reference code: the chosen way where several are possible, checked formulas and numbers, limits, an order that matters (a migration before the code that needs it). Not a script of files and edits: a step that follows from `What`, `New Code` and the reference is left out
12. **States and texts** — every state from the dry run with how it looks, and every static text verbatim
13. **Existing checks to update** — from the dry run: the file and name of each check and its new expectation. Omit the section when there are none
14. **Tests** — the new tests of the task: kind, file and the behaviour each one holds, plus `Real page` — what only the live backend can show. A task without logic says `none` and why. The section says what to cover, not how to write it
15. **Test setup** — for the real-page checks and the manual ones, from the dry run's «Real-page setup» point: accounts by ID, required and created data, allowed destructive actions, what stays for manual checking. Nothing to check on the real page → one line that says so
16. **Blockers** — always `None` for a planned task (blocked tasks were moved out in step 7)
17. **Notes** — edge cases and gotchas only; no open questions, no "need to check"
18. **Decisions** — the user's answers (from sorting and from step 6) that concern this task, verbatim; `/run-tasks` treats them as requirements
19. **Estimated complexity** — simple / standard / complex (based on research)
20. **Commit** — a ready-to-use commit message for this task, written to status.md only (see "Commit Message Rules" below)

**Shared rules.** `/run-tasks` reads the header of tasks.md and the entry of its own task, not the whole file. Put what applies to every task into the `Shared` block of the header, and make each entry complete without the others: what it needs from another task is written in it, not referred to as "see Task 3".

**The tooling task.** When the user agreed to set up the tests in step 6, the plan gets one task «Налаштувати тести» of Type `code` that follows «Set Up the Tooling» of the `write-tests` skill. It has `Source: none` and does not count towards the batch size. Every task that writes tests depends on it, so it runs first; in a plan extended with "Add new tasks only" it takes the next free ID, and the dependency keeps the order. Its `Decisions` hold the user's answer with the agreed packages.

**The QA task.** After the ready tasks, always add one more task with ID `QA` and Type `qa` — exactly as in the template below. `/run-tasks` executes it last, when every other task is `done` or `blocked`. By then every task has its tests, so it does three things: compiles the `## Testing` instructions that `/run-tasks` wrote into the files of the done tasks into one `done/MM-YYYY/DD-MM-YYYY/qa.md`, which the user hands to QA; runs the whole test set and, with `Browser: yes`, reviews the e2e screenshots; and opens the real page — with `Api: yes` also sends requests to the running API — only for the steps no test covers and for the `Real page` points. It has no `Source`, no commit and no research — everything it needs is described in `/run-tasks`, section «QA Task». If no task is ready (all of them moved to `blocked/` in step 7), there is no plan and no `QA` task.

### 9. Determine Task Order
- Tasks with no deps first
- Then by dependency chain
- A backend task goes before the page that uses it
- Within same priority — simpler tasks first (build foundations before complex features)
- Group related tasks when it makes sense
- The `QA` task is always the last entry

### 10. Write tasks.md + status.md
Write both files with the detailed format below. Every planned task starts as `pending`.

### 11. Show Comprehensive Summary

When called from `/sort-and-plan`, do not write a separate final message — `/sort-and-plan` merges this content into its own final report.

Otherwise report to user (Ukrainian, as the final text of the turn — no tool calls after it):
- Tasks analyzed (`todo/` entries)
- Codebase areas researched
- Design references matched
- Tasks created (with complexity breakdown)
- Tasks moved to `blocked/` — **highlight these prominently**, with the reason and what the user must provide to unblock each one
- Decisions recorded from the user's answers (short list, so the user can spot a misunderstanding)
- What does not match between the tasks, designs, API and code, and how the plan settles each case
- Entries left in `todo/` for the next plan, if the batch did not take all of them
- Tests: the kinds the plan writes, the tasks that need none, and with `Tests: none` or `unit` — why
- What the user has to do before `/run-tasks`: environment variables to add, a database service to start
- The real page and the API (with `Browser: no` or `Api: no` — one line saying what is off and why): what the `QA` task checks on the live backend, the accounts the plan uses, and the ones missing from `.project-meta/qa/accounts.md` that the user has to add before `/run-tasks` (or that the tests will create)
- Recommended execution order explanation

---

## tasks.md Format (Full)

Every date in tasks.md and status.md is DD-MM-YYYY, taken from `currentDate` and converted: `2026-09-25` → `25-09-2026`.

```markdown
# Tasks

Goal: Overall goal
Sources: todo/items-list.md, todo/item-details/
Later: todo/items-export.md
Browser: yes
Tests: unit, e2e
Created: DD-MM-YYYY

Shared:
- Rules, facts and decisions that apply to every task of the plan

---

## Task 1: Short title
- **What:** Detailed description of what needs to be built
- **Source:** todo/items-list.md
- **Deps:** none
- **Type:** visual
- **Complexity:** standard
- **Design:** screenshots/list__design.md
- **Screenshots:** screenshots/list.png

### Existing Code to Reuse
- `src/components/ui/data-table.tsx` — base table component with sorting/pagination
- `src/hooks/use-pagination.ts` — pagination state management
- `src/services/api-client.ts` — configured axios instance

### Reference Implementation
- `src/app/(dashboard)/users/page.tsx` — similar list page, follow this pattern
- `src/app/(dashboard)/users/components/users-table.tsx` — table structure reference

### API
- `GET /api/v1/items` — list with pagination (params: page, limit, search)
- `DELETE /api/v1/items/:id` — delete single item
- Response: `{ data: Item[], meta: { total, page, limit } }`

### New Code
- `src/app/(dashboard)/items/page.tsx` — main list page (Server Component)
- `src/app/(dashboard)/items/components/items-table.tsx` — table with columns from design
- `src/types/item.ts` — Item interface
- `src/services/items.ts` — API service functions
- `src/hooks/use-items.ts` — React Query hook

### Done When
- `/items` shows a table with 6 columns, 10 rows per page, and opens from the sidebar
- Search keeps only the items whose name matches, and resets the page to 1
- Delete asks for confirmation, removes the row and shows the toast; a failed request keeps the row and shows the server error
- `viewer` sees no Delete button
- `check-errors` and the tests of `items` pass

### Approach
- Search and pagination live in the URL, as in `users/page.tsx`, so a filtered list can be shared
- After deleting the last row of a page the list goes back one page: the API returns 404 for an empty page

### States and Texts
- Loading — skeleton rows as in `users-table.tsx`
- Empty — text "No items yet", no button
- Delete — confirmation modal "Delete this item?", after success toast "Item deleted" and list refetch

### Existing Checks to Update
- `src/config/navigation.test.ts` — «sidebar links»: the list gets `Items` after `Users`

### Tests
- unit `src/hooks/use-items.test.tsx` — пошук скидає сторінку на 1; після видалення останнього рядка список повертається на попередню сторінку
- e2e `e2e/items.spec.ts` — список і пагінація, пошук, видалення з підтвердженням, відмова сервера, порожній стан, `viewer` без кнопки Delete
- Real page: формат `ownerName` у відповіді списку (swagger: просто `string`)

### Test Setup
- Акаунти: `admin`
- Дані: наявний список, тест нічого не створює і не видаляє
- Вручну: нічого

### Blockers
- None

### Notes
- Table has 6 columns — on narrow viewports the table scrolls horizontally, as in `users-table.tsx`

### Decisions
- (sorting, DD-MM-YYYY) Q: Bulk delete — is there an API? A: "поки що ні, кнопку не робимо, буде в наступному спринті"
- (planning, DD-MM-YYYY) Q: Search — server-side or client-side? A: "серверний, параметр search уже є"

---

## Task 2: Another title
- **What:** Detailed description
- **Source:** todo/item-details/
- **Deps:** 1 (needs Item type from Task 1)
- **Type:** mixed
- **Complexity:** complex

...

(the entry of a `backend` task is in `references/backend.md`, «Entry of a Backend Task»)

---

## Task QA: Інструкція для QA
- **What:** Зібрати інструкції `## Testing` усіх done-задач цього плану в один файл `done/MM-YYYY/DD-MM-YYYY/qa.md` для QA; заблоковані задачі — у розділ «Не входить у тестування». Прогнати весь набір автотестів. Переглянути скріншоти e2e і звірити їх з дизайном, а на реальній сторінці пройти лише те, чого тести не показують. Флоу — `/run-tasks`, секція «QA Task».
- **Source:** none
- **Deps:** усі інші задачі плану (`done` або `blocked`)
- **Type:** qa
- **Complexity:** simple
```

`Later` is left out when nothing waits for the next plan. A plan with `backend` or `fullstack` tasks has the line `Api: yes` or `Api: no` after `Browser`. With `Api: yes` the `What` of the `QA` task gets one more sentence: «Реальними запитами до API перевірити те, чого тести не показують.» With `Browser: no` the sentence «Переглянути скріншоти e2e…» is replaced with «Браузерного прогону в цьому плані немає.»; with `Tests: none` the sentence «Прогнати весь набір автотестів.» is left out as well.

## status.md Format

```markdown
# Tasks Status
Updated: DD-MM-YYYY

## Progress: 0/N (0%)

| # | Task | Type | Complexity | Status | Blocker |
|---|------|------|------------|--------|---------|
| 1 | Task title. \| feat: add items list page with search and delete | visual | standard | pending | |
| 2 | Another task. \| fix: map api errors to form fields | mixed | complex | pending | |
| QA | Інструкція для QA | qa | simple | pending | |
```

**Type values:** `visual` / `code` / `mixed` / `backend` / `fullstack` for regular tasks; `qa` only for the `QA` task.

**Status values:** `pending` -> `research` -> `running` -> `done` / `blocked`

Planning writes only `pending` rows. `blocked` is set by `/run-tasks` when a blocker appears during execution; a task with a non-empty `Blocker` column is always `blocked`, never `pending` — `/run-tasks` picks only `pending` tasks. When the user resolves a blocker, they (or you, on their instruction) clear the column and set the status back to `pending`.

The Task cell ends with the task's commit message, appended after the title as plain text — no parentheses, brackets, backticks or other wrapping — so the user can select and copy it straight from the status table. The title and the commit message are separated by a period and an escaped pipe: `<title>. \| <commit>` (the pipe must be written as `\|` so it does not break the markdown table column).

Example: `Project і Trade Type на детальній WO (SCRUM-357). \| fix: resolve project and trade type names on work orders`

The `QA` task changes no code, so its Task cell is the title only, without the separator and a commit message.

---

## Commit Message Rules

Every task except `QA` gets one commit message, generated at planning time and written to status.md only — appended to the Task cell after the title, separated by `. \|` (period, space, escaped pipe), without parentheses or any wrapping. It is not duplicated in tasks.md. It is a title line only, meant to be copied as is:

- Conventional Commits format: `<type>: <summary>`. Types: `feat` (new behaviour), `fix` (bug fix), `refactor` (no behaviour change), `chore` (tooling, config, generated code), `test`, `docs`. Pick by what the task changes for the user or the codebase, not by task label.
- English, imperative mood, lowercase, no trailing period, no task ID, no ticket link.
- Short: one line, aim for 50 characters, never more than 72. Name the outcome, not the list of files or steps.
- One message per task even if the task touches many areas — pick the main outcome; details belong to the PR description, not the commit title.

**Examples:**

Task: "T1.10 — login and second factor on the real API"
Commit: `feat: connect auth flow and two-factor verification`

Task: "T1.5a — generate contract types in packages/api-client"
Commit: `chore: generate api-client types from contract`

Task: "T1.19 — API error mapping, retry on forms, field validation"
Commit: `feat: map api errors to forms with retry`

Too long, do not write like this: `feat: implement login page, OTP verification step, session cookie refresh, useMe hook and error handling for the real API`

---

## Rules

1. **Never delete or rewrite task files** — the user manages them; the only allowed changes are moving a task to `blocked/` and appending/replacing its `## Blocked` block (step 7)
2. **Plan only `todo/`** — never read `waiting/` or `done/`, never plan `blocked/` tasks
3. **Every claim must be verified** — don't say "component exists" without finding it via Glob/Grep
4. **Include exact file paths** — every referenced component/service must have its real path
5. **One task per logical unit** — don't combine unrelated changes
6. **Verify API exists** before planning tasks that call it — missing in our own backend → a `backend` task; missing in somebody else's → ask in step 6; no answer -> the task moves to `blocked/`
7. **Zero open points per planned task** — the dry run (step 5) must leave nothing for `/run-tasks` to ask
8. **Highlight ALL blocked tasks prominently** — user must see them immediately
9. **Use `helper` agents for broad searches and flow tracing** — save context for analysis; never use the built-in Explore agent
10. **$ARGUMENTS from user are MANDATORY instructions** — apply them to the planning process
11. **Ask questions if ambiguous** — better to ask than to guess wrong; all questions in one batch (step 6), via AskUserQuestion, never as text in the chat
12. **Record every user answer verbatim** in the task's `Decisions` section — answers that live only in the chat are lost for `/run-tasks`
13. **Never overwrite an existing plan without asking** (step 0)
14. **Every plan ends with the `QA` task** (step 8) — including a plan extended with "Add new tasks only"
15. **Every task that changes logic names its tests** (`Tests` section); a task without them says why. The packages for tests are the user's decision, asked once per project
