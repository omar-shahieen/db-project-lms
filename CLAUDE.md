# CLAUDE.md

Library management system for the Suez Canal University Library (a graded course project). Nx monorepo: NestJS REST API, React web app, PostgreSQL.

## Layout

| Path | Contents |
| :--- | :--- |
| `apps/api` | NestJS 12 API using `pg` directly (no ORM). Modules: auth, catalog, members, loans, fines, reservations, reports-admin |
| `apps/web` | React 19, Mantine 9, TanStack Query 5, React Router. Pages in `src/pages`, routes in `src/router.tsx` |
| `libs/shared` | `@library-lms/shared`: enums, Zod schemas and DTO types used by both apps |
| `db/migrations` | Flyway versioned schema, one file per business area (`V1__catalog` to `V6__reservations`) |
| `db/repeatable` | PL/pgSQL functions, triggers and views per business area (`R__...`), applied alphabetically |
| `db/seed/seed.sql` | Deterministic demo data (truncates, then inserts) |
| `db/queries` | `queries.sql` is a graded deliverable; `schema.sql` is generated |
| `docs` | ERD (`erd.mmd`), data dictionary, UI design plan |

## Commands

```bash
npm run db:up           # Postgres + Flyway in Docker
npm run db:seed         # load demo data
npm run db:reset        # DELETES the DB volume, then migrates and seeds
npm run dev             # API on :3000/api, web on :4200 (proxies /api)
npm run compose:up      # full stack in Docker, web on :8080, API on :3001
npm run build
npm run lint
npm run db:dump-schema  # regenerate db/queries/schema.sql
npm run test:db         # triggers, functions, constraints
npm run test:e2e        # API through Supertest
npm run test:web        # component tests
```

Demo password is `Library@2026`: `admin@library.edu` (admin), `amira.staff@library.edu` (staff), `nadia.hassan@example.com` (member).

## Verify every change

Run these after each change and before reporting it as done:

1. `npm run db:up` (Postgres and Flyway in Docker)
2. `npm run build`
3. `npm run test:db`, `npm run test:e2e`, `npm run test:web`
4. `npm run dev:all`, then check `http://localhost:3000/api/health` and `http://localhost:4200`

The tests reseed the database.

## Data model

11 tables: category, publisher, author, book, book_author, copy, member, user_account, loan, fine, reservation.

- There is no `staff` table. Staff and admins are `user_account` rows with `name` and `job_title`; members are `user_account` rows linked by `member_id`.
- There is no `member.email`. Join `user_account` on `member_id`.
- `loan.issued_by` references `user_account`. `issue_loan()` requires an active staff or admin account.
- Soft delete (`deleted_at`) applies to author, book, copy and member. Loans and fines are never deleted.

## Business rules (enforced in PL/pgSQL)

Change these in `db/repeatable`, not in the API. The numbers live in `library_policy()`; the web app reads them from `/api/policy`.

- Loan period is 14 days, at most 5 active loans per member, one renewal (not if overdue or reserved).
- Fine is 5 EGP per late day, capped at 100 EGP.
- A title with copies on loan cannot be archived, and a member with books on loan cannot be deleted.
- A title can be reserved only when no copy is available. A ready hold expires after 3 days (`expire_holds()`, swept every minute by the API); cancelling or expiring it releases the copy. A member has at most one open hold per title.
- Custom SQLSTATE codes `P0001`-`P0007` are mapped to HTTP responses in `apps/api/src/common/pg-exception.filter.ts`.

## Conventions

- SQL is parameterized. Multi-statement writes go through `DatabaseService.withTransaction`.
- Inject Nest providers explicitly with `@Inject(...)`, as existing classes do.
- Auth is a JWT in an httpOnly cookie. `JwtAuthGuard` and `RolesGuard` are global; use `@Public()` and `@Roles(...)`.
- Validate request bodies with `ZodValidationPipe` and a schema from `libs/shared`.
- API responses are camelCase, mapped from snake_case rows in the services.

## Gotchas

- `test:db` and `test:e2e` reseed the database at `DATABASE_URL` (default: the local dev DB), wiping its data.
- Seed dates are fixed around November 2026, so overdue counts depend on today's date. Do not hard-code them in tests.
- A direct `tsc -p apps/api/tsconfig.app.json` can report stale `@library-lms/shared` types. Run `npm run build` first.
- The migrations were rewritten in place. A database created before that needs `npm run db:reset`.
- `docs/library_management_system.svg` and `library_management_system_implementation_plan_sql.md` still describe the old design with a `staff` table.
