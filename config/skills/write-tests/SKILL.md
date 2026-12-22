---
name: write-tests
description: Automated tests for the work that was just done, frontend and backend — decides whether the change needs tests at all, picks the kind (Vitest + React Testing Library for hooks, helpers, stores and services; Playwright e2e on mocked API responses for pages and UI flows; for a NestJS backend unit tests of services and Supertest api tests of endpoints on a real test database), writes and runs them, and leaves the e2e screenshots the QA pass reviews. Also sets up the test tooling of a project, once and only after the user's ok. Called by the completion gate of the global CLAUDE.md and by /run-tasks for every task that adds, changes or removes logic; use it also when the user asks for tests directly — «напиши тести», «покрий тестами», «налаштуй тести», «додай e2e». NOT a browser run through the Playwright MCP against the real backend (that is test-dev).
---

# Write Tests

## Additional context
$ARGUMENTS

## Purpose

By the end of a task its logic is covered by tests that are already green. The QA pass at the end of a plan then runs the whole set, looks through the e2e screenshots, and opens the real page only for what tests on mocked data cannot show.

Three kinds of tests, each for its own part of the code:

| Kind | Covers | Tooling | Where |
|------|--------|---------|-------|
| **unit** | hooks, helpers, mappers, validation schemas, stores, services of either side | Vitest + React Testing Library; backend — the runner of the project (Vitest or Jest) | `*.test.ts(x)` next to the file; NestJS — `*.spec.ts` |
| **e2e** | pages, forms, tables, modals, navigation, access by role | Playwright Test, API responses mocked | `e2e/<feature>.spec.ts` |
| **api** | endpoints of our own backend: validation, access, status, body, data | Supertest on the whole app, a real test database | `test/<feature>.e2e-spec.ts` |

**The change touches server code → read `<skill dir>/references/backend.md` in full before writing.** It holds everything about api tests, the test database and the tooling of a backend. The sections «Unit Tests», «E2E Tests» and «Set Up the Tooling» below are about the frontend.

The conventions of the project win over this file: an existing runner, folder or helper is used as it is. In a project that is not React, unit tests go through the runner it already has; in a project without a web page there is no e2e. In a monorepo every app keeps its own runner and scripts: run the tests where the changed code lies.

---

## Step 1: Does the Change Need Tests

The question is whether behaviour changed, not how many lines did.

- **Yes** — logic was added, changed or removed: a condition, a calculation, a request and its handling, validation, state, filtering, sorting, pagination, a redirect, access by role, what happens after a click or a submit. A new page or form always has logic: at least its loading, empty and error states. A new endpoint always has it too: at least its validation and its access. A migration is held by the api tests, which apply it.
- **No** — only the look or the wording changed: a text, a colour, a spacing, an icon, the order of static blocks. Also types without runtime effect, configs, generated code, a refactor whose behaviour existing tests already hold.
- **A bug fix** — yes, always: a test that reproduces the bug. Write it before the fix and see it fail; a test that was green before the fix proves nothing.
- **Removed logic** — update the tests that relied on it, and check that what stays works without it (the button is gone, the request is no longer sent). Deleting a test, even one of a deleted function, needs the user's ok (global CLAUDE.md, «Межі змін»): in a plan it is asked at planning, otherwise together with the other questions of the task.

No tests needed → one line in the report with the reason, and the skill is finished. Do not write a test only to have one.

Cover the logic of this change. Old untested code around it is not part of the task: name it in the report if it is risky.

## Step 2: What the Project Allows

1. **Plan header.** In `/run-tasks` the `Tests` line of tasks.md already holds the answer: `none`, or a list of `unit`, `e2e`, `api`. The `### Tests` section of the task lists what to cover.
2. **Project `CLAUDE.md`.** Browser runs or Playwright are ruled out → no e2e; api tests need no browser and stay. The user declined the test tooling → no tests of the declined kind, and no question about it again.
3. **Tooling.** Look in `package.json` and the configs (`vitest.config.*`, `jest.config.*`, `playwright.config.*`, the project's own check scripts). A runner that exists is used; never add a second one next to it.
4. **Tooling is missing** → «Set Up the Tooling» below, for a backend — the section of the same name in `references/backend.md`. It starts with a question to the user.

## Step 3: Pick the Kind

- Logic that can be called without a page → unit. It is faster and shows exactly what broke.
- What the user does and sees on a page → e2e.
- What an endpoint of our own backend answers and to whom → api. The e2e of the page that uses it still runs on mocked answers, with the shape taken from this contract.
- The same case is not tested twice. The calculation and its edge cases are unit; e2e checks that the page uses it, with one case.
- A component is covered by the e2e of its page. A component test with RTL is for a component with its own complex behaviour that several pages use (a date range picker, a combobox).

---

## Unit Tests

- One `it` — one behaviour, named by it: `returns to the previous page after the last row is deleted`, not `works correctly`.
- Edge cases of the logic: empty and `null` input, boundaries, a failed request, a repeated call.
- Hooks — `renderHook` with the providers they need. Every test creates its own `QueryClient`, otherwise the cache leaks between tests.
- Mock at the border of the app — the service module or the HTTP client (`vi.mock('@/api/services/items.service')`) — and never the hook or helper under test. Type the mocked data with the DTO types of the project.
- Wait with `waitFor` / `findBy*`. Time — `vi.useFakeTimers()` and `vi.setSystemTime()`, not a real delay.
- No snapshots of markup.

## E2E Tests

The API is always mocked: no real backend, no real accounts, no data created anywhere. `e2e/support/test.ts` gives every spec three things:

- `api.on(method, pathname, response)` — the response of an endpoint. `pathname` is full (`/api/v1/items/:id`); a function instead of an object reads the request or changes the answer between calls. A request without a mock gets 501 and fails the test, so nothing reaches the real API unnoticed.
- `api.requests(method, pathname)` — what the page sent: the body of a submit, the query of a search.
- `shot(name)` — a full-page screenshot into `test-results/screens/<spec>/<name>.png`.

```ts
import type { ItemDto } from '@/api/types/items';
import { expect, test } from './support/test';

const items: ItemDto[] = [
  { id: 1, name: 'Alpha' },
  { id: 2, name: 'Beta' },
];

test('keeps the row when the server refuses to delete it', async ({
  page,
  api,
  shot,
}) => {
  api.on('GET', '/api/v1/items', { json: items });
  api.on('DELETE', '/api/v1/items/:id', {
    status: 409,
    json: { message: 'Item is in use' },
  });

  await page.goto('/items');
  await page.getByRole('button', { name: 'Delete Alpha' }).click();

  await expect(page.getByRole('alert')).toHaveText('Item is in use');
  await expect(page.getByRole('row')).toHaveCount(3);
  await shot('04-delete-refused');
});
```

**What to cover** — the `Done When` points and the states of the task: the main flow, the first visit without data, a failed request, validation, every role that sees something different, a direct URL when the page depends on it.

**Mocks come from the contract.** Take the shape from swagger and the types of the project, never from memory. Type the fixtures with the DTO types, so a changed contract breaks `check-errors` instead of hiding behind an old mock; data that several specs share lives in `e2e/fixtures/<domain>.ts`. Include awkward values: a long name, `null` where the contract allows it, zero, more than one page.

**The real-page list.** A mock proves how the page behaves with the answer you gave it, not that the backend gives this answer. Whatever you had to guess goes to the list the QA pass checks on the real page:
- a field whose format the contract does not define (a date as ISO or a timestamp, a full name or a login, the values of a `string` that is really an enum);
- a response the contract does not describe: what comes back after an action, the shape of an error;
- behaviour a mock cannot reproduce: a real session, a file in storage, a websocket, a redirect to another service.

What the contract states clearly is not on the list.

**Screenshots.** `shot` after the assertion that proves the state is on the screen — one per state a designer would look at: filled, empty, error, an open modal, validation messages; also at 390×844 when the task has a mobile layout (`test.use({ viewport: { width: 390, height: 844 } })`). Names go in the order of the flow: `01-list`, `02-empty`. They are for review by eye, not baselines: no `toHaveScreenshot`, because fonts differ between machines and every design change would break it.

**Locators** — `getByRole`, `getByLabel`, `getByText`. `data-testid` only when nothing else identifies the element. No CSS classes.

**Waiting** — assertions on a locator wait by themselves. No `waitForTimeout`, no `retries` to hide a flaky test: find what it does not wait for. Time on the page — `page.clock`.

**Session.** A page behind a login gets a fake session the way the project stores it (`page.addInitScript` for storage, `context.addCookies` for a cookie) plus a mock of the "current user" endpoint; the helper lives in `e2e/support/session.ts` and takes the role. Tokens are obvious fakes. Nothing from `.project-meta/qa/accounts.md` ever gets into a test.

**Data loaded on the server** (React Server Components, `getServerSideProps`, route loaders) does not pass through the browser, so `page.route` and `api` cannot mock it. Find out how the page gets its data before writing the spec. For Next.js there is an experimental test mode (`next/experimental/testmode/playwright` with the `testProxy` flag); otherwise a small mock server that the API URL points to. Check the current docs with `ctx7`. Both change the app config, so ask the user first.

---

## Run

Run only the tests of this change while working; `<pm>` comes from the lock file:

```bash
<pm> exec vitest run src/hooks/use-items.test.tsx
<pm> exec playwright test e2e/items.spec.ts
```

The two do not depend on each other: start them in one call, in parallel. Before the task is finished run the whole unit set once (`<pm> run test`) and, of the e2e, the specs whose pages the change touches. The whole e2e set runs once — in the QA pass of the plan, or at the end of the task when there is no plan.

- `playwright.config.ts` starts the dev server by itself and stops it afterwards, or uses the one that already runs. This is the allowed exception to "do not run dev".
- `Executable doesn't exist` → `<pm> exec playwright install chromium`, then repeat. In the dev container it installs without root; a recreated container needs it again.
- Chromium does not start because system libraries are missing (a session on the host, outside the dev container) → the e2e did not run. No `sudo`, no workaround: the report says first that the specs are written but were not run, and gives the command.
- **Every run empties `test-results/`,** also a run of one spec: the screenshots of the others are gone after it.

After the first green run open the screenshots of your specs with `Read`. A loader, a half-open modal or an empty block means `shot` came too early: add the assertion it has to wait for. A broken layout is a bug of the task: fix it now.

A red test: find out whether the code, the test or the mock is wrong before changing anything. The rule for tests that existed before is in the global CLAUDE.md, «Межі змін».

## Output

For the report of the task:

```
Тести: unit — 6 нових, усі пройшли; e2e — 4 нові, усі пройшли (відповіді API підмінені); api — 7 нових, усі пройшли (реальна тестова база)
Файли: `src/hooks/use-items.test.tsx`, `e2e/items.spec.ts`, `test/items.e2e-spec.ts`
На реальній сторінці перевірити: формат `ownerName` (swagger: просто string) | нічого
```

Only the kinds that were written are named.

No tests → `Тести: не потрібні — <причина>`. Written but not run → this is the first line of the report, not the last.

Green e2e means that the page works with the mocked answers. Say it this way; do not write that the feature was tested with the backend.

---

## Set Up the Tooling

Once per project, and only after the user agreed: new packages are always their decision.

**Ask** via AskUserQuestion, together with the other questions of the task or the plan. Name the packages, what each kind gives, and offer: unit and e2e (recommended), only unit, no tests. In a project that rules out browser runs offer only unit. A refusal, full or partial, is written into the project `CLAUDE.md` as one line with the date, so that it is not asked again.

**Install** as devDependencies with the package manager of the project:
- unit — `vitest jsdom @testing-library/react @testing-library/dom @testing-library/user-event @testing-library/jest-dom`, plus `@vitejs/plugin-react` if it is missing (Next.js needs it here too: its tsconfig keeps JSX as is);
- e2e — `@playwright/test`.

**Copy the templates** from `<skill dir>/templates/` with `cp -n`, never over an existing file, and adapt them:

| Template | Goes to | Adapt |
|----------|---------|-------|
| `vitest.config.ts` | project root | the alias, the folder in `include` |
| `vitest.setup.ts` | project root | — |
| `playwright.config.ts` | project root | the port, the package manager in `command` |
| `e2e/support/test.ts` | same path | `API_PREFIX` — the prefix of API requests that go to the app's own origin |

They were checked on Vitest 5.1, React Testing Library 16.3 and Playwright 1.66. On another major version check the options with `ctx7` first. `include` keeps Vitest away from `e2e/`: without it Vitest picks up the `*.spec.ts` files too. The fixture callback is called `provide`, because the usual name `use` trips `react-hooks/rules-of-hooks`.

**Then:**
1. Scripts: `"test": "vitest run"`, `"test:e2e": "playwright test"`. `check-errors` does not include them.
2. `test-results/` and `playwright-report/` go to `.gitignore` and `.prettierignore`.
3. `tsc` and the linter must see `e2e/` and the new configs. In a Vite project with `tsconfig.app.json` / `tsconfig.node.json` add them to the `include` of `tsconfig.node.json`.
4. `<pm> exec playwright install chromium`.
5. Write one real unit test and one e2e that opens the first page, and run both. The tooling is ready when they are green and `check-errors` is clean.

## Rules

1. **Behaviour changed → a test; only the look or the wording → no test**, and the report says which one it was.
2. **The API in e2e is always mocked**; a guess in a mock goes to the real-page list. **The database in api tests is always real** and its name ends with `_test`.
3. **Only what ran is green** — a test that was written but not run is named as such, first.
4. **Never make a test pass by weakening it** — no `skip`, no `retries`, no looser expectation, no deletion without the user's ok.
5. **No packages without the user's ok**, one question per project.
6. **No secrets and no real data** in tests, fixtures or screenshots.
7. **Test code follows the code rules** of the global CLAUDE.md: English, no task numbers, no comments about the design or the state of the backend.
