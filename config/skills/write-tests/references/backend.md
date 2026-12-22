# Backend Tests

Read this when the change touches server code. `SKILL.md` stays in force: when a test is needed (Step 1), one behaviour per `it`, no weakening, the output block. This file adds the kinds, the database and the tooling of a backend. The examples are NestJS; another framework keeps the rules and uses its own test client.

## Kinds

| Kind | Covers | How | Where |
|------|--------|-----|-------|
| **unit** | the rules of a service, a policy, a mapper, a calculation | the class with its dependencies replaced | `*.spec.ts` next to the file |
| **api** | an endpoint as the client sees it: validation, access, status, body, what is in the database afterwards | Supertest on the whole `AppModule`, a real test database | `test/<feature>.e2e-spec.ts` |

NestJS calls the second kind e2e and runs it with `test:e2e`. In plans and reports it is **api**, because **e2e** already means a browser test of a page.

- A new or changed endpoint always gets api tests: a mocked repository stays green when the query, the constraint or the migration is wrong.
- Unit is for logic with several cases. A service that only passes data through is held by its api test.
- Not tested twice: the cases of a calculation are unit, the api test checks one of them through the endpoint.

## What to Cover per Endpoint

Take the cases from the contract of the task; the ones that do not apply are left out:

1. success — the exact status, the body, and the change seen through a following request;
2. invalid input — one test per rule that matters, plus a field the client must not set;
3. no session (401), a role without the right (403), a record of another user;
4. a missing record (404), a duplicate (409), a repeated request when the action must not run twice;
5. a list — empty, filtered, the last page, `limit` above the maximum;
6. a failure in the middle of a transaction leaves nothing half-written.

Assert the exact status: `@Post()` answers 201 by default, also for an action that creates nothing. Check that the response has no extra fields (`toEqual` on the body).

```ts
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { createTestApp } from './support/app.js';
import { cleanDatabase } from './support/database.js';

describe('DELETE /api/items/:id', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    app = await createTestApp();
  });
  beforeEach(cleanDatabase);
  afterAll(() => app.close());

  it('does not delete an item of another user', async () => {
    const anna = await signIn(app, 'anna');
    const boris = await signIn(app, 'boris');
    const { body: item } = await request(app.getHttpServer())
      .post('/api/items')
      .set(anna)
      .send({ name: 'Alpha' })
      .expect(201);

    await request(app.getHttpServer())
      .delete(`/api/items/${item.id}`)
      .set(boris)
      .expect(404);

    const { body } = await request(app.getHttpServer())
      .get('/api/items')
      .set(anna)
      .expect(200);
    expect(body).toHaveLength(1);
  });
});
```

`signIn` is a helper of the project in `test/support/`: it creates a user and returns the headers of their session. One test goes through the real login route, the rest take the shortest way the project has.

**What is replaced.** Only what must not be real: mail, payments, other services, the clock — through `overrideProvider` in `createTestApp`. The database, the guards and the validation stay real. A guard registered as `{ provide: APP_GUARD, useClass: X }` cannot be overridden; it needs `useExisting: X` plus `X` in `providers`.

**The `Real page` list.** For a backend it holds what the tests replaced: a real letter, a real payment, the format of a third-party answer. Nothing replaced → `нічого`.

## The Test Database

Three rules, whatever the database and the ORM are:

1. **A separate database whose name ends with `_test`.** The tests empty it, so the helper refuses any other name. Never point the tests at the dev database.
2. **The real migrations build it**, not `synchronize` or `db push`: this way every run checks the migrations too.
3. **Every test starts from an empty database** and creates what it needs. The files share one database, so they run one after another.

`TEST_DATABASE_URL` holds the address. An app that is configured by separate variables (`DB_HOST`, `DB_NAME`) gets them set from it in the test config.

**No database is reachable** (the dev container has none, and there is no docker inside it, so Testcontainers does not work there either) → one question per project via AskUserQuestion, explained in plain words:
- add a database service to the compose file of the dev container (recommended). The file lies outside the project, `~/docker-dev/projects/<project>/docker-compose.yml`, and the container has to be recreated: give the user the fragment from `templates/api/compose.db.yml` and the commands `dock down`, `dock up`. The version of the image is the one production uses;
- PGlite: Postgres inside the test process, no service. Only Postgres, and the ORM must have a driver for it: check with `ctx7`;
- only unit tests: the endpoints stay unchecked until the QA pass.

The answer goes into the project `CLAUDE.md` as one line. Until the database is there, api tests are written but not run, and the report says so first.

## Set Up the Tooling

`nest new` already brings the runner, Supertest and both scripts: ESM projects get Vitest, CommonJS projects get Jest. Keep what the project has; moving from Jest to Vitest is a separate task. What is missing is the database part. The user agrees to it once per project, together with the packages (`pg` and `@types/pg`, if they are missing).

| Template (`templates/api/`) | Goes to | Adapt |
|-----------------------------|---------|-------|
| `test/support/database.ts` | same path | the table of applied migrations; another client for a database that is not Postgres |
| `test/support/global-setup.ts` | same path | the package manager and the script that applies the migrations |
| `test/support/app.ts` | same path | the adapter (`FastifyAdapter`, `NodeAdapter`), when it is not Express |
| `vitest.config.e2e.ts` | project root | Vitest only; merge into the existing file |
| `jest-e2e.json` | `test/` | Jest only; merge into the existing file |
| `test/support/jest-env.ts` | same path | Jest only |

- Copy with `cp -n`. In a CommonJS project drop `.js` from the relative imports and from `supertest/types.js`.
- `configureApp(app)` in `src/app.setup.ts` holds the global pipes, filters and prefix; `main.ts` calls it too. If they are still inside `main.ts`, move them there: this changes app code, so name it in the report.
- The script that applies the migrations: TypeORM `typeorm migration:run -d <data source>`, Drizzle `drizzle-kit migrate`, MikroORM `mikro-orm migration:up`, Prisma up to 7 `prisma migrate deploy`. Prisma 8 has other commands: check with `ctx7`. TypeORM reads compiled files, so its script builds the app first.
- The tooling is ready when one unit and one api test are green, a run against a database without `_test` in its name is refused, and `check-errors` is clean.

The templates were checked on NestJS 12.7, TypeORM 1.1 and Postgres 18, with Vitest 5.1 (ESM) and Jest 30 (CommonJS).

## Run

```bash
<pm> exec vitest run src/items/items.service.spec.ts
<pm> run test:e2e test/items.e2e-spec.ts
```

Unit and api do not depend on each other: start them in one call, in parallel. Two api runs at once share one database and break each other. Before the task is finished: the whole unit set, and the api files of the changed modules; the whole api set runs in the QA pass of the plan, or at the end of the task when there is no plan. The tests need no running server.

- `ECONNREFUSED` — the database is not running: a blocker, name it. Do not switch the test to a mock to get it green.
- `ERR_REQUIRE_ASYNC_MODULE` — Jest with NestJS 12 needs Node 24.9 or newer.
- `ERR_PNPM_IGNORED_BUILDS` — the packages are installed, but pnpm 12 waits for the user's decision about build scripts and exits with an error. Give the user `pnpm approve-builds`.
- `Nest can't resolve dependencies` in a unit test — a dependency is not listed in `providers` of the testing module.
