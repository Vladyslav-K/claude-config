# HTTP Checks

The second channel of the QA skills, next to the browser: real requests to the running API. `engine.md` stays in force; this file replaces its «Log In» and «Run» for the checks that have no page. Read it when the run has at least one such check.

## Which Channel

- The check is about what a person sees or does on a page → the browser, also when the backend was written in the same plan.
- The check is about an endpoint and no page shows it (a status, a refusal, a role, a body, an API without a frontend) → HTTP.
- A page exists, and the point is what the backend answers → the browser step with the real response, as in `engine.md`.
- A letter, a payment, a queue, a cron without a manual start → ⚠️ with the reason.

One run may use both. The checks share one numbering, and every check says which channel proved it.

## Preflight

The Playwright MCP is not needed: a run with only HTTP checks also works on the host.

1. **API address.** The port comes from the project `CLAUDE.md`, then `.env.example`, then `src/main.ts`, then the default 3000. Add the global prefix (`setGlobalPrefix`) and the version. In a repo with a frontend and a backend the two have different ports.
2. **Server.** Something answers on the port → use it and never touch it. Nothing answers → start the script of the project (NestJS: `start:dev`) by the engine's «Preflight», item 3. Starting it needs a database: `ECONNREFUSED` or a missing variable in the log is a blocker, name it. `.env` is not opened or edited.
3. **Migrations.** The log or a 500 says that a table or a column is missing → the dev database is behind. Apply the pending migrations when the backend is ours, the process skill may change data and the database is local; otherwise it is a blocker.
4. **Runtime.** `mkdir -p .project-meta/qa/_runtime && cp <shared>/scripts/qa-http.mjs .project-meta/qa/_runtime/`. It needs Node 20.11 or newer.

## Run

One script per scenario: `.project-meta/qa/<run>/scripts/NN-<slug>.mjs`, written with `Write`, run with `node <path>`. A re-run is the same call.

```js
import path from 'node:path';
import { scenario } from '../../../_runtime/qa-http.mjs';

await scenario(
  {
    base: 'http://localhost:3000/api',
    dir: path.resolve(import.meta.dirname, '..'),
    login: {
      path: '/auth/login',
      body: (account) => ({ email: account.login, password: account.password }),
      token: (body) => body.accessToken,
    },
  },
  async ({ step }) => {
    await step(1, 'no-session', {
      request: { path: '/items' },
      expect: { status: 401 },
    });
    const created = await step(2, 'create', {
      as: 'admin',
      request: { method: 'POST', path: '/items', body: { name: 'QA Item 1' } },
      expect: { status: 201, body: { id: Number.isInteger, name: 'QA Item 1' } },
    });
    await step(3, 'foreign-delete', {
      as: 'employee-01',
      request: { method: 'DELETE', path: `/items/${created.body.id}` },
      expect: { status: 404 },
    });
  },
);
```

- `scenario(options, body)`: `base` — the address with the prefix; `dir` — the run folder; `login` — the login route. A session in a cookie → leave `token` out. `readonly: true` refuses every method except GET, HEAD and OPTIONS. A host that is not local is refused; `allowRemote: true` only with the user's ok.
- `step(n, slug, { as, request, expect })`: `as` — an account ID from `accounts.md`, without it the request goes without a session. `request` — `method`, `path`, `query`, `headers`, `body` (an object, or `FormData` for a file). It returns `status`, `headers` and `body` for the next steps.
- `expect` — `status`, `headers`, `body`. Only the listed keys are compared: an exact value, a RegExp, or a function that returns `true`. An array is compared with its length. To prove that a field is absent: `passwordHash: (value) => value === undefined`.
- A mismatch does not stop the script. No connection, a failed login, or a path that got `undefined` from an earlier step stops it: the steps after it are not ✅.

**Accounts.** The runtime reads the login and the password from `accounts.md` by itself. They are never written into a script, a command or the chat. An account with a code, a magic link or SSO → ask the user for a token and have them export it in the shell as `QA_TOKEN_<ID>` (`QA_TOKEN_EMPLOYEE_01`), not send it to the chat.

**Evidence.** The script prints for every step the lines `request` and `response`, and saves the full exchange into `http/NN-<slug>.json` of the run folder. Passwords, tokens and cookies are masked. Personal data is not: treat the folder like the screenshots.

**Statuses.** ✅ — `ok: true` for a step whose `expect` holds the expectation of the check. A status alone proves a refusal; a success also needs the body, and a change needs a following GET that shows it. What the API does not show may be checked with one read-only query to the local database.

**Log of the server.** A 500 is always a problem, even when the check expected an error. Take the cause from the log of the server you started.

**Data.** «Safety on a real backend» of the engine applies. Letters, payments and webhooks to real people or services — only with the user's ok, also from a local server: it may hold real keys.

## In the Documents

Instead of a screenshot a check carries the request and the response from the output of the script:

```markdown
### 3. Чужий item не видаляється ✅
Дія: видалити item адміна під employee-01.
Очікується: 404, item лишається у списку.
Фактично: як очікується.
Запит: `DELETE /api/items/7 · employee-01`
Відповідь: `404 · 3 ms · {"message":"Not Found","statusCode":404}`
Перевірено: HTTP, реальний бекенд
```

- In `issues.md` and `findings.md` «Де» is `DELETE /api/items/:id · роль employee`, «Доказ» is the request and the response, «Як відтворити» lists the requests in order.
- Code blocks do not fit the PDF converter: keep every exchange in one line of inline code.
- The environment line of the header names the address of the API and the database (`локальна`, `стенд`).
