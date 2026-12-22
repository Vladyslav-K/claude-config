# QA Engine

Shared mechanics of the three QA skills: `test-dev`, `test-independent` and `test-sanity`. This file is not a skill and is never run on its own.

The skill that sent you here is called **the process skill** below. It decides what is checked, where the expectations come from and what happens with a failed check. This file decides how the browser is driven, where the files go and how the documents look. Where the process skill says something different from this file, the process skill wins.

**Two channels.** A check is proved in the browser or by a real HTTP request to the running API. This file is about the browser. A run with at least one check that no page shows (an endpoint, a role, a refusal, an API without a frontend) also needs `<shared>/http.md`: read it in full before the first step. A run without a browser check skips the Playwright MCP, the warm-up, the browser runtime and «Log In».

- `<shared>` — the folder of this file; its scripts are in `<shared>/scripts/`.
- **A check** — one unit the process skill gives a status to: a scenario step (`test-dev`), a requirement of a task (`test-independent`), a page or its state (`test-sanity`).
- **The scope** — what the run checks: the scenario, the tasks, or the pages the user named.

## Files

```
.project-meta/qa/
├── accounts.md                  # Test accounts and created entities (user + you)
├── .auth/<account-id>.json      # Saved browser sessions, one per account
├── _artifacts/                  # MCP output dir (files saved without an explicit name)
├── _runtime/                    # Copies of <shared>/scripts/qa-runtime.js and qa-http.mjs made by «Preflight»
└── MM-YYYY/                     # Month folder: groups the runs created in that month
    └── DD-MM-YYYY-<process>-<slug>/   # One folder per run
        ├── report.md            # Every check of the run with its status and screenshot
        ├── issues.md            # Only the checks that fail; not created when nothing fails
        ├── findings.md          # Bugs and observations outside the scope; not created when there are none
        ├── report.pdf           # PDF copy of each existing .md with embedded screenshots («PDF»)
        ├── issues.pdf
        ├── findings.pdf
        ├── findings/NN-<slug>.png  # Screenshots for findings.md
        ├── scripts/NN-<slug>.js    # Scenario scripts («Run»); a re-run calls the same file; .mjs — HTTP
        ├── http/NN-<step>.json     # Requests and responses of the HTTP checks, secrets masked
        └── screens/01-<step>.png   # Screenshots of the checks (report.md and issues.md);
                                    # screens/e2e/ — copies from the e2e tests (test-dev, QA pass)
```

- **`<run>`** everywhere is the path `MM-YYYY/DD-MM-YYYY-<process>-<slug>` relative to `.project-meta/qa/`, e.g. `10-2026/05-10-2026-dev-test-feedback-fixes`. The month folder is the month of the run folder's date (`05-10-2026` → `10-2026`).
- **`<process>`** names the QA process that made the folder: `dev-test`, `independent` or `sanity`. The process skill says how `<slug>` is built; it is lowercase English kebab-case. The date is the day the folder was created, in DD-MM-YYYY (`currentDate` `2026-09-25` → `25-09-2026`); every other date in the QA skills uses the same format.
- **Re-run** of the same run (after a fix, on another day — even in another month) reuses its existing folder where it already lies, including an older folder without `<process>` in its name: empty `screens/` and `http/` first, then write the new run. `scripts/` is kept: the re-run calls the same files, edited only where the scenario or a selector changed. `report.md` and `issues.md` describe the latest run; `report.md` keeps one line per previous run in «Історія прогонів». `findings.md` and `findings/` are never emptied: new findings are appended (see «findings.md»). The PDFs are made again from the updated `.md` files.
- `.project-meta/` is in the user's global gitignore on the host. `.auth/` and `accounts.md` hold live credentials and tokens, and screenshots show real data of the environment: never copy them anywhere else. The PDFs embed the screenshots and carry the same data.

---

## Preflight

1. **MCP.** Load the tools with ToolSearch `select:mcp__playwright__browser_run_code_unsafe,mcp__playwright__browser_navigate,mcp__playwright__browser_snapshot,mcp__playwright__browser_find,mcp__playwright__browser_click,mcp__playwright__browser_type,mcp__playwright__browser_fill_form,mcp__playwright__browser_select_option,mcp__playwright__browser_press_key,mcp__playwright__browser_wait_for,mcp__playwright__browser_take_screenshot,mcp__playwright__browser_resize,mcp__playwright__browser_console_messages,mcp__playwright__browser_network_requests,mcp__playwright__browser_storage_state,mcp__playwright__browser_set_storage_state,mcp__playwright__browser_handle_dialog,mcp__playwright__browser_close`. If the `playwright` server is missing or failed to connect (typical for a session on the host, outside the dev container), stop: the run did not happen — say so in the output, with the reason. Never replace it with "the code looks right".
2. **App URL.** Take the port from the project `CLAUDE.md`, then the `dev` script in `package.json` (`-p`, `--port`), then the framework default (Next 3000, Vite 5173). Check with `curl -s -o /dev/null -w '%{http_code}' http://localhost:<port>`.
3. **Dev server.** If nothing answers, start the project's `dev` script yourself (the package manager comes from the lock file; NestJS calls the script `start:dev`) in its own process group, so it can be stopped completely:
   ```bash
   setsid sh -c 'echo $$ > /tmp/dev-<project>.pid; exec <pm> run dev' > /tmp/dev-<project>.log 2>&1 < /dev/null &
   ```
   The pid is written by the process itself: `$!` can hold the number of a `setsid` that has already ended, and then the server cannot be stopped by it.
   Poll the URL until it answers (up to ~90 s); on timeout read the log and report the blocker. Remember that you started it. A server that was already running is never touched. When the page calls an API on localhost and its code lies in this repo, the page needs both servers: check the API too and start it the same way (starting a backend that is not ours changes nothing in it, so it is allowed), with its own log and pid file (`/tmp/dev-<project>-api.pid`).
4. **Folder.** `mkdir -p .project-meta/qa/<run>/screens`. If `accounts.md` does not exist, create it from the template in «accounts.md» below.
5. **Warm-up.** The dev server compiles a page on its first request, and that time lands on `browser_navigate`. Collect the page paths the run will open and request them all in one Bash call with `run_in_background: true`, then go on without waiting for it:
   ```bash
   printf '%s\n' /items /items/new /settings | xargs -P 4 -I{} curl -s -o /dev/null --max-time 120 -w '%{http_code} {} %{time_total}s\n' 'http://localhost:<port>{}'
   ```
   Only plain page paths: no query strings, tokens, magic links, API endpoints or any URL whose GET changes data. A dynamic segment (`/items/[id]`) only with an ID that is already known.
6. **Runtime.** The scripts of «Run» call a runtime that lives on the page. The MCP reads script files only inside the project and its output dir, so copy the runtime into the project first — `mkdir -p .project-meta/qa/_runtime && cp <shared>/scripts/qa-runtime.js .project-meta/qa/_runtime/` — and install it with `browser_run_code_unsafe` and `filename: ".project-meta/qa/_runtime/qa-runtime.js"` (no open page is needed); the call returns `"qa runtime installed"`. The runtime survives navigation and `browser_set_storage_state`. A script that returns `{ error: 'qa runtime missing' }` (a new tab, the browser was closed) → install it again and repeat the script.
   If the response of this call has a «Ran Playwright code» section, the MCP runs without `--codegen none` and echoes every script back into the context: go on, and name it in the output.

## Log In

1. Collect the accounts the run needs (by role or by ID from `accounts.md`).
2. For each account: if `.auth/<account-id>.json` exists — `browser_set_storage_state` with it, open a protected page and check that the app did not send you to the login screen. A valid session → use it.
3. Otherwise log in through the UI with the credentials from `accounts.md`. A one-time code, magic link or 2FA you cannot receive → ask the user for it in plain text (open question), with the login it is for. Then save the session: `browser_storage_state` → `.project-meta/qa/.auth/<account-id>.json`.
4. No account for a required role → create it through the app if an available account can do that and the process skill allows the run to create data (see «accounts.md»); otherwise ask the user.
5. Switch accounts inside a run with `browser_set_storage_state` (it clears the previous session).
6. Never take a screenshot of a login form with typed credentials.

## Run

Most of the run time is the model's turn after every tool call, and most of the context is what the calls carry. So a scenario runs as one script in one call instead of one call per click, the script carries only its steps (the waits, marks and error collection come from the runtime of «Preflight», item 6), and it returns only what the statuses need. The step-by-step tools are for learning a page before its script and for diagnosing a failure. «A scenario» here is a group of checks that share a page or a flow.

1. **Selectors first.** Take roles, labels and texts from the scenario or the requirement (UI texts are exact). When the process skill allows reading the app code, also from the code under test. If that is not enough, or the code is off limits — `browser_find` for a single element, or `browser_snapshot` limited to the region under test with `target` (or `depth`); a snapshot of the whole page only when nothing narrower works. Prefer `getByRole`, `getByLabel`, `getByText`.
2. **One script per scenario**, written with `Write` to `.project-meta/qa/<run>/scripts/NN-<scenario-slug>.js` (`NN` — the number of its first step) and run with `browser_run_code_unsafe` and `filename` (that path, relative to the project root) instead of `code`. A re-run is the same call; a fix of a selector is an `Edit` of the file, not a new script. The script is built as in the example below and calls the runtime, which:
   - runs the steps in order; after every step waits for the page to settle (loaders gone, finite animations finished), then saves `NN-<step-slug>.png` into `dir` — the absolute path of `screens/` (project root + `.project-meta/qa/<run>/screens`) — with `animations: 'disabled'`, and with `fullPage: true` when the step sets it (the checked content is below the fold); the numbering is continuous through the whole run;
   - shows on every screenshot where the step acted: a mouse arrow at the point the step clicked or hovered, and no arrow in a step that did not. Keyboard and form actions (`fill`, `pressSequentially`, `press`, `selectOption`, `setInputFiles`) do not move the arrow, so after them the step calls `mark(locator)` with their target, and the screenshot gets a red frame around it;
   - waits for its default loader selectors plus `loaders` — the selectors of the project's own loader, spinner and skeleton components: look them up in the code before the first script when the process skill allows reading it, otherwise learn them from the page itself (an element reported in `pending`, or a loader visible on a screenshot and found with `browser_find`). An element that is not a loader but matches them (it stays in `pending` on a finished page) goes to `ignore`, otherwise every step waits 10 s for it;
   - compares what the step's `read` returned with its `expect` and returns only `{ n, shot, ok: true }` for a step that matched; a mismatch returns `ok: false`, the URL and, per key, the expected and the actual value; a step without `expect` returns its `actual` and URL. Long strings, long lists and deep nesting are clipped, so `read` returns the checked values, not whole tables. `pending` lists what was still loading or animating when the wait gave up;
   - collects console errors, uncaught exceptions and responses with status ≥ 400, deduplicated with a count; `track: ['requestfailed']` adds failed requests (except `ERR_ABORTED`), `track: ['mutations']` the requests other than GET, HEAD and OPTIONS;
   - stops at the first step that throws and returns its error and a `-fail` screenshot, because later steps depend on it; independent checks (a list of pages, roles or unrelated requirements) set `continueOnError: true` and go on after a failure.

   The script itself:
   - fits in about a minute: every wait has an explicit timeout of up to 10 s, navigation up to 30 s; a longer scenario is split into several scripts by its steps. A call that runs over 120 s is moved to the background by Claude Code — do not touch the browser until its notification arrives;
   - never contains passwords or tokens — the session comes from «Log In»; a native `confirm` / `alert` is handled with `page.once('dialog', (d) => d.accept())` before the action that opens it.
3. **Statuses from the result.** Put the scenario's expectation of every step into `expect` — an exact value, a RegExp for a text that must contain something, or a function `(actual) => boolean` for anything else — then ✅ / ❌ come from this comparison, not from the script finishing without an error. A step without `expect` is compared by you with its returned `actual`. A step the script did not reach is not ✅. A step with a non-empty `pending` is not ✅ until a re-take shows the finished state.
4. **Screenshot review.** After every script, open every screenshot it saved with `Read` before giving any status: the returned values alone are not evidence. A step is ✅ only when both its values and its screenshot match the expectation. A screenshot with a loader or skeleton, a half-transparent modal or overlay, an empty block where content is expected, or a state that differs from the returned values was taken too early: find the signal the step missed (wait for the content itself, add the loader to `loaders`), fix the script file and re-take the step. The same picture after the fix means the app never finishes → ❌ with the cause. The arrow and the red frame are the runtime's own marks, not part of the app: check that they sit on the step's target; a step that typed, selected or uploaded and has no frame is missing `mark`. Screenshots from the interactive tools carry no marks and are reviewed the same way.
5. **Script error or ❌.** Take `browser_snapshot` of the current state (with `target` when the problem is in one region) and continue this scenario step by step with the interactive tools (`browser_click`, `browser_fill_form`, …, `browser_take_screenshot` into the same numbering), then go to «A Failed Check». A wrong selector is a script bug, not an app ❌: fix the selector in the script file and re-run it.
6. **No fixed waits.** Never `browser_wait_for` with `time`, never `page.waitForTimeout` or polling loops with sleeps. Playwright actions already wait for their element. Wait for a concrete signal: `browser_wait_for` with `text` / `textGone`; in scripts `locator.waitFor()`, `page.waitForURL()`, `page.waitForResponse()`. Wait for the content the step checks, not for its container: a dialog, a section or a page shell appears before its data, and Playwright counts an element with `opacity: 0` as visible, so a wait for a dialog resolves on the first frame of its fade-in.
7. **Console and network.** The errors the script returned, plus, for steps done with the interactive tools, `browser_console_messages` with `level: "error"` and `browser_network_requests` for the API host. Unexpected errors and 4xx/5xx go to the report even if every check passed; errors that do not belong to the scope also go to `findings.md`.
8. **Findings outside the scope.** Anything broken or suspicious you notice along the way that is not one of the run's checks (a bug on a neighbouring page, a broken layout, a wrong text, a failing request of another feature) goes to `findings.md` right away, before the next step — with a screenshot in `findings/`. Do not fix it and do not skip it.
9. **Design comparison** (when the process skill asks for it): screenshot at the design's viewport without marks — the step sets `clean: true` and does not call `mark` — open it with `Read` and compare with the design material; list every visible difference. Call it a visual comparison, not a pixel diff.
10. **Responsive:** repeat the relevant steps at 390×844 for mobile and 768×1024 for tablet when the scope asks for it — `page.setViewportSize()` inside the script or `browser_resize` — then restore 1440×900.
11. **Statuses:** ✅ — observed as expected; ❌ — observed differently; ⚠️ — not checked, with the reason (needs an email, a code the user did not send, a third-party service, data the environment lacks). Never mark ✅ what you did not see.
12. `browser_close` when the run is finished.

Script — the file holds only the steps; the waits, marks, error collection and clipping come from the runtime. A step is `act` (actions and the wait for its content), `read` (the values to check; it runs after the page settled, so the values and the screenshot show the same state) and `expect`:

```js
async (page) => {
  if (!page.__qa) return { error: 'qa runtime missing' };
  return page.__qa.scenario(
    { dir: '<project root>/.project-meta/qa/<run>/screens', loaders: ['.app-loader'] },
    async ({ step, mark }) => {
      await step(1, 'items-list', {
        act: async () => {
          await page.goto('http://localhost:3000/items', { timeout: 30000 });
          await page.getByRole('row').nth(1).waitFor({ timeout: 10000 });
        },
        read: async () => ({ columns: await page.locator('thead th').allInnerTexts() }),
        expect: { columns: ['Name', 'Status', 'Owner', 'Created', 'Updated', 'Actions'] },
      });
      await step(2, 'search', {
        act: async () => {
          const response = page.waitForResponse((r) => r.url().includes('search=abc'), { timeout: 10000 });
          const search = page.getByPlaceholder('Search');
          await search.fill('abc');
          mark(search);
          await response;
        },
        read: async () => ({
          rows: await page.getByRole('row').count(),
          first: await page.getByRole('row').nth(1).innerText(),
        }),
        expect: { rows: (n) => n > 1, first: /abc/i },
      });
    },
  );
}
```

- `scenario(options, body)`: `dir` (required); `prefix` — put before the screenshot number, when the process skill names one; `loaders`, `ignore` (a CSS selector), `continueOnError`, `track`.
- `step(n, slug, { act, read, expect, fullPage, clean })`: only `act` is required.
- The file ends with the closing brace of the function, without `;`: the MCP wraps the file in parentheses.

A re-run of a scenario is the same file again, one call.

**Safety on a real backend.** The app talks to a real API. Delete, bulk-change, send invites or emails, pay — only on entities this run created (recorded in `accounts.md`), or after the user's ok via AskUserQuestion. Emails for new accounts only by the template in `accounts.md`. Scripts follow the same rule. A process skill may be stricter (a run that changes no data at all) — then its rule applies.

## A Failed Check

1. Repeat the step once — rule out timing (wait for the element or the request, not a fixed sleep).
2. Still ❌ → the process skill says what happens next: fix the code, ask the user, or only record the failure. The check stays ❌ in `report.md` and gets its entry in `issues.md` unless a later re-run shows it passing.

## Stop the Dev Server

Stop the dev server you started in «Preflight» once the run (with its fixes and re-runs) is finished: `kill -TERM -- -$(cat /tmp/dev-<project>.pid)`, check that the port no longer answers. Started the API too → the same with its pid file. In the output say that you stopped it.

---

## Documents

A run produces up to three documents. Every problem lives in exactly one of them: the test is where it was observed, not what caused it.

| Document | What it holds | When it exists |
|----------|---------------|----------------|
| `report.md` | Every check of the run with its status and screenshot — the full record. The template is in the process skill. | Always, when the run happened |
| `issues.md` | Only the checks that are ❌ at the end of the run — what does not work in the scope. | Only when at least one check is ❌ |
| `findings.md` | What you noticed outside the scope, and observations that are not a failed check. | Only when there is at least one finding |

**A document without content is not created.** A run where every check passed ends with `report.md` alone, and the output says that there are no issues and no findings. Never add an entry to `issues.md` or `findings.md` in order to have something to show: an entry exists only for something you observed and can prove with a screenshot, a console line or a request.

### issues.md

Ukrainian. The short document the user opens to see what does not work, without reading the whole `report.md`. One entry per ❌ check, with the same name and the same screenshot as in `report.md`.

- **Built at the end of the run**, from the final statuses: after every fix, re-run and answer of the user. It is written anew on every run and describes the latest run only. A check that failed and passes now is not in it — its story stays in «Проблеми» and «Історія прогонів» of `report.md`.
- **Only ❌.** ⚠️ checks are not failures: they stay in «Перевір сам» of `report.md` and in the output.
- **Self-contained.** The reader does not open `report.md`: «Як відтворити» starts from entering the app, UI texts, URLs and role names are exactly as in the app.
- **Screenshots** are the ones of the failed check from `screens/`; when one picture does not show the problem, take a closer one into `screens/` with the same number (`12-search-detail.png`).
- **Order** as in `report.md`; the entries are numbered anew from 1.
- **No ❌ at the end of the run → no `issues.md`.** If the folder holds `issues.md` / `issues.pdf` from a previous run, delete both and say so in the output: a stale list of problems that are already fixed misleads the reader.
- Credentials never appear here — accounts by `ID`.

```markdown
# Проблеми: <та сама назва, що в report.md>
_Дата: DD-MM-YYYY · Прогін N · процес: test-dev | test-independent | test-sanity_

**Не проходить:** ❌ 2 із 41 перевірки · повний звіт — `report.md`

### 1. <назва перевірки, як у report.md> ❌
Задача: <назва задачі> · `done/MM-YYYY/DD-MM-YYYY/<файл>`
У звіті: крок 12
Де: `/items` · роль admin · 1440×900
Очікується: <очікування кроку | дослівна цитата вимоги із задачі>
Фактично: <що видно, буквально>
Як відтворити: <кроки від входу в застосунок>
Причина: <механізм з file:line | 4xx/5xx з URL і статусом | текст помилки консолі | не встановлено>
Рішення юзера: <відповідь з AskUserQuestion | не питав>
![12](screens/12-search.png)
```

The lines «Задача» and «Рішення юзера» are left out when the process has no tasks or never asks the user about a failure. «Причина» names only what the process skill allows you to establish.

### findings.md

Ukrainian. Every bug or finding outside the scope noticed during the run: pre-existing bugs, backend errors, problems of neighbouring features, suspicious behaviour. It is a list for the user to decide on later, not a to-do for you.

- Create it on the first finding of the run; no findings → no file.
- One finding — one entry, written right when you notice it. A finding already in the file is not duplicated: add the run number to its `Прогони`.
- On a re-run keep the old entries. A finding that no longer reproduces gets `не відтворюється в прогоні N`; never delete entries.
- A failed check of the run is never a finding: it goes to `issues.md`, whatever its cause.
- Screenshots go to `findings/NN-<slug>.png` (own numbering), so a re-run that empties `screens/` does not lose them.
- Credentials never appear here — accounts by `ID`.

```markdown
# Знахідки поза скоупом: <та сама назва, що в report.md>

### 1. <коротка назва> — баг | бекенд | спостереження
Де: `/team` · роль admin · 1440×900
Що видно: <що саме не так, буквально>
Як відтворити: <кроки, якщо відрізняються від сценарію>
Причина: <механізм з file:line | 4xx/5xx з URL і статусом | не встановлено>
Доказ: ![01](findings/01-team-avatar.png)
Рішення юзера: <відповідь з AskUserQuestion | не питав — не впливає на перевірки прогону>
Прогони: 1, 2
```

## PDF

The last step of every run with a `report.md`: once `report.md`, `issues.md` and `findings.md` are final (every fix, re-run and answer of the user is written into them), make a PDF copy of each existing one next to it, so a document can be sent as one file without `screens/` and `findings/`. The `.md` files stay the source and are not changed. No `report.md` (the run did not happen, or was skipped) → no PDF. No `issues.md` or no `findings.md` → no PDF of it.

Printing runs in its own Node process with its own Chromium, not through the Playwright MCP, so the test sessions are not touched.

1. **Prerequisites** — one call:
   ```bash
   python3 -c "import PIL" && ls -d /usr/local/lib/node_modules/@playwright/mcp/node_modules/playwright-core && fc-list | grep -iE "dejavu|emoji"
   ```
   No `PIL`, no `playwright-core`, or no `DejaVu Sans` / `Noto Color Emoji` fonts → no PDF: name what is missing in the output. Never substitute another tool or install a package without the user's ok.
2. **Convert and print** — every document that exists, in one call:
   ```bash
   RUN=<project root>/.project-meta/qa/<run>; TMP=/tmp/qapdf-<run folder name>
   mkdir -p "$TMP"
   set --
   for d in report issues findings; do
     if [ -f "$RUN/$d.md" ]; then python3 <shared>/scripts/md2html.py "$RUN/$d.md" "$TMP/$d.html" "QA $d" && set -- "$@" "$d"; fi
   done
   node <shared>/scripts/print.js "$TMP" "$RUN" "$@"
   ```
   `missing images: …` means a link in the `.md` points to a file that does not exist: fix the link or retake the screenshot, then convert again.
3. **Check:** `pdfinfo <file>.pdf | grep Pages`; render the first page, the last page and a page with a mobile screenshot (`pdftoppm -r 60 -png -f <N> -l <N> <file>.pdf "$TMP/p<N>"`) and open them with `Read`: Cyrillic without boxes, colour ✅ ❌ ⚠️, inline code on a grey background, tables with borders, every `###` heading and its text on the same page as its screenshot (no text left at the bottom of one page with its screenshot on the next), the page number at the bottom. No `pdfinfo` / `pdftoppm` → say that the PDF was not checked visually.
4. `rm -rf "$TMP"`.

The converter knows only the markup of the templates: headings, paragraphs, `- ` lists, tables, `**bold**`, `_italic_`, `` `code` ``, `![alt](path)`. Numbered lines print as plain lines. Code blocks, nested lists, links and quotes are not supported: keep them out of the three documents, or extend `md2html.py` when the templates change. Every `###` block (a check of `report.md`, an entry of `issues.md` or `findings.md`) is printed as one unbreakable unit: a block that does not fit the rest of the page starts on the next one, and a wide screenshot is capped at 200 mm in height so a block with one screenshot always fits a page. Screenshots are embedded as JPEG with `quality=82`; lower it in the script only when the user asks for a smaller file.

---

## accounts.md

The single source of test credentials for the project. The user fills in «Базові»; you append everything the runs create — nothing created during a run may be lost.

```markdown
# Тестові акаунти

Середовище: <URL застосунку і хост API, на якому живуть ці акаунти>
Email для нових акаунтів: <шаблон від юзера, наприклад name+qa-{n}@company.com>

## Базові
| ID | Роль | Логін | Пароль | Вхід | Нотатки |
|----|------|-------|--------|------|---------|

## Створені під час тестів
| ID | Роль | Логін | Пароль | Вхід | Створено | Де і звʼязки | Прогін |
|----|------|-------|--------|------|----------|--------------|--------|

## Створені сутності
| Сутність | Назва / ID | Створено | Ким (ID акаунта) | Прогін |
|----------|------------|----------|------------------|--------|
```

- `ID` — short, unique, lowercase (`admin`, `employee-01`); it names the session file `.auth/<ID>.json` and is how reports refer to the account.
- `Вхід` — `пароль`, `код на пошту`, `magic-link`, `SSO`. Codes and links come from the user at login time.
- **Write immediately.** A created account or entity (company, team, invite) gets its row right after the app confirms the creation — before the next step, so a crashed run loses nothing. Bulk creation (30 users) — one row per account as each one is created.
- **New credentials:** the email by the template in the file header; no template → ask the user once and write the answer into the header. Passwords — `openssl rand -base64 18`, adjusted to the form's validation rules.
- **Never delete rows.** An account or entity removed by a run gets `видалено DD-MM-YYYY` in its notes.
- **Secrets stay here.** Passwords from this file go only into the login form fields. They never appear in the documents of a run, the chat, code, comments or commit messages — reports name accounts by `ID`.
- Accounts belong to the environment in the header: if the app now talks to a different API host, say so before using them.

## Common Rules

1. **Observed only** — ✅ means you saw it. In the browser: a snapshot, the values a script returned or matched against `expect`, and the step's screenshot opened with `Read`. By HTTP: the real response matched against `expect`. The rest is ❌ or ⚠️ with a reason.
2. **Every created account and entity goes to `accounts.md` right away.**
3. **Credentials never leave `accounts.md` and `.auth/`** — not into the documents, the chat, code or screenshots.
4. **Destructive or outward-facing actions** only on the run's own entities or with the user's ok.
5. **A failed check goes to `issues.md`, everything outside the scope goes to `findings.md` right away** — one problem, one document.
6. **No empty documents** — `issues.md` and `findings.md` exist only when there is something real to put into them; nothing is invented to fill them.
7. **Stop what you started** — the dev server you launched; never touch a server the user runs.
8. **One script file per scenario on the runtime, no fixed waits** — the step-by-step tools only to learn a page or to diagnose a failure; a snapshot is narrowed with `target` whenever the region is known.
