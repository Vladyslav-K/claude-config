# Planning Backend Tasks

Read this when at least one task adds or changes server code. It adds to the steps of `SKILL.md` and does not repeat them. The rules of the code itself are in the `backend-work` skill: read it before the dry run, so the plan does not contradict it.

## Research (step 3)

Read one module that is closest to the task in full, then find:

- **Stack** — the version of NestJS, ESM or CommonJS, the HTTP adapter, the ORM and the database, the start script and the port.
- **Conventions** — the global prefix and versioning, the validation style, the error body, pagination, response types, the names of routes and files.
- **Access** — how a request gets its user, the global guards, how a public route and a role are declared, how the owner of a record is checked.
- **Data** — the tables or entities the task touches with their constraints and indexes, the folder of migrations, the scripts that create and apply them.
- **Side effects** — mail, payments, queues, cron, webhooks: which provider wraps each one and how it is switched off outside production.
- **Consumers** — who already calls an endpoint the task changes: the frontend of this repo, other services, jobs.
- **Tests** — `*.spec.ts`, `test/*.e2e-spec.ts`, the helpers in `test/support/`, and whether a test database exists (`write-tests`, `references/backend.md`).

## Dry Run Points (step 5)

Walk through every endpoint, job or migration of the task:

- **Contract** — method, path, input fields with their rules, the status and the body of success, every refusal with its status and text. Which response fields the client really needs.
- **Access** — who may call it: without a session, each role, the owner of the record and everybody else. What a stranger gets, 403 or 404.
- **Data** — each new column: type, required or not, default, unique, what happens to it when the parent is deleted. Which index serves the list.
- **Rows that already exist** — what the migration does with them. A required column without a default, a unique rule on repeated values, a changed type: name the order of the steps. A migration that loses data is a question.
- **Order and repetition** — what has to succeed together; what happens with two requests at the same moment and with the same request sent twice.
- **Limits** — the page size and its maximum, the size and the type of a file, how often the action may be called.
- **Side effects** — what is sent, when, and what the user sees when the other service does not answer.
- **Configuration** — new environment variables: the name, an example value, who sets it. The user adds the value to `.env` before the task runs, so it goes to the summary.
- **Clients that exist** — whether the change breaks them. A renamed or removed field, another type or status is a question, not a detail.
- **What the frontend task needs** — when a page follows, every element of its design has a field in the contract. Check it now: a missing field found on the page costs a second migration.

A user who is new to backend sees these questions: each option says what happens to the feature or the data, and the first one is the recommendation with its reason.

## Splitting a Fullstack Entry (step 8)

An entry that needs an endpoint and a page becomes two tasks with the same `Source`:

1. `backend` — the endpoint with its migration, access and api tests. It goes first.
2. `visual` / `mixed` / `code` — the page. `Deps` names the backend task, and its `### API` repeats the contract in full, because `/run-tasks` reads only the entry of its own task.

One task of Type `fullstack` stays whole only when the backend part is small: a field or a parameter in an existing endpoint, without a new table and without a new access rule.

## Entry of a Backend Task

The template of `SKILL.md` with these differences:

- `Type: backend`. No `Design`, `Screenshots` and `States and Texts`, unless the task defines texts of errors or letters: then they are verbatim.
- `### API` holds the whole contract, also for endpoints that do not exist yet.
- `### Data` holds the schema change and the migration. No change of the schema → the section is left out.
- `### Done When` is written as requests and answers.
- `### Test Setup` names the accounts, the data and the side effects that must stay switched off.

```markdown
## Task 1: Ендпоінт видалення item
- **What:** Власник видаляє свій item. Item, який є в замовленні, видалити не можна.
- **Source:** todo/items-delete.md
- **Deps:** none
- **Type:** backend
- **Complexity:** standard

### Existing Code to Reuse
- `src/common/guards/session.guard.ts` — глобальний, кладе юзера в запит
- `test/support/app.ts` — `createTestApp()`

### Reference Implementation
- `src/projects/projects.service.ts` — видалення з перевіркою власника в запиті

### API
- `DELETE /api/v1/items/:id` — власник item або `admin`
- 204 без тіла
- 400 — `id` не число; 401 — немає сесії; 404 — item немає або він чужий; 409 `Item is used in an order` — item є в замовленні

### Data
- `order_items.item_id` — зовнішній ключ без каскаду (зараз ключа немає). Перед ним міграція має прибрати рядки з неіснуючим `item_id`: рішення в Decisions

### New Code
- `src/items/items.controller.ts`, `src/items/items.service.ts` — метод `remove`
- `src/migrations/<timestamp>-order-items-fk.ts`

### Done When
- `DELETE /api/v1/items/:id` власника відповідає 204, і item зникає зі списку
- чужий і неіснуючий `id` відповідають однаково: 404, запис лишається
- item із замовлення відповідає 409, запис лишається
- міграція проходить на порожній базі і на базі із замовленнями
- `check-errors`, unit і api тести `items` проходять

### Approach
- 409 береться з помилки зовнішнього ключа, а не з окремого запиту перед видаленням: інакше замовлення може зʼявитись між перевіркою і видаленням

### Tests
- api `test/items.e2e-spec.ts` — 204, 400, 401, 404 для чужого й неіснуючого, 409 для item із замовлення
- Real page: нічого

### Test Setup
- Акаунти: `admin`, `employee-01`
- Дані: тест створює item і замовлення сам і видаляє лише їх
- Вручну: нічого

### Decisions
- (planning, DD-MM-YYYY) Q: Рядки замовлень з неіснуючим item — видалити чи лишити? A: "видалити, це сміття"
```
