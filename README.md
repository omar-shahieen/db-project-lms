# Suez Canal University Library: Library Management System

A web application for running a university library. Members search the catalog, reserve books and follow their loans. Staff lend and take back books, manage members and collect fines. Administrators also manage staff accounts and see reports.

This guide assumes you have never seen the project before.

- [What is in the system](#what-is-in-the-system)
- [Run it](#run-it)
- [Use it](#use-it)
- [Library rules](#library-rules)
- [How the project is built](#how-the-project-is-built)
- [Database files](#database-files)
- [Commands and tests](#commands-and-tests)
- [Making a change](#making-a-change)
- [Team division](#team-division)
- [Troubleshooting](#troubleshooting)

## What is in the system

| Part | What it does | Built with |
| :--- | :--- | :--- |
| Web app | The screens people use in the browser | React 19, Mantine 9, TanStack Query 5 |
| API | Receives requests from the web app, checks who is asking, talks to the database | NestJS 12, `pg` (no ORM) |
| Database | Stores the data and enforces the library rules | PostgreSQL 17, Flyway 13.9 |

A request goes: **browser → web app → API → database**.

## Run it

You need [Node.js](https://nodejs.org) 22.12 or newer and [Docker](https://www.docker.com/products/docker-desktop/) with Compose. Start Docker first.

```bash
npm install        # download the libraries (first time only)
npm run db:up      # start the database and create the tables
npm run db:seed    # load the demo data
npm run dev        # start the API and the web app
```

Then open **<http://localhost:4200>**. No configuration file is needed.

| Service | Address |
| :--- | :--- |
| Web app | <http://localhost:4200> |
| API | <http://localhost:3000/api> |
| API health check | <http://localhost:3000/api/health> |
| Database | `localhost:5432`, database `lms_db`, user `lms_user`, password `lms_password` |

### Run everything in Docker instead

```bash
npm run compose:up     # build and start the database, API and web app
npm run db:seed        # load the demo data
npm run compose:down   # stop
```

The web app is then at <http://localhost:8080> and the API at <http://localhost:3001/api>. This uses the same database as the steps above.

## Use it

Sign in with one of the demo accounts. They all use the password `Library@2026`.

| Role | Email |
| :--- | :--- |
| Admin | `admin@library.edu` |
| Staff | `amira.staff@library.edu` |
| Member | `nadia.hassan@example.com` |

What each role can do:

| Task | Member | Staff | Admin |
| :--- | :---: | :---: | :---: |
| Browse the catalog and open a book | Yes | Yes | Yes |
| See own loans and reservations | Yes | | |
| Issue and return books (circulation desk) | | Yes | Yes |
| Add and edit members, books and copies | | Yes | Yes |
| Record a fine payment | | Yes | Yes |
| See reports | | Yes | Yes |
| Waive a fine, delete a member, archive a book | | | Yes |
| Manage staff accounts and roles | | | Yes |

Things to try:

1. As **staff**, open the circulation desk, issue an available copy to a member, then return it.
2. As a **member**, open a book with no available copy and reserve it.
3. As **admin**, open the dashboard to see the reports.

Useful cases in the demo data: Omar Farouk already has the maximum of 5 loans, Sherif Kamel's membership has expired, and copy 17 is lost. The demo dates are around November 2026, so which loans are overdue depends on the day you run it.

## Library rules

The database enforces these, so they hold no matter which screen or script changes the data.

| Rule | Value |
| :--- | :--- |
| Loan period | 14 days |
| Active loans per member | At most 5 |
| Renewal | Once, not if the loan is overdue or the title is reserved |
| Late fine | 5 EGP per day, at most 100 EGP |
| Reservation | Only when no copy is available, one per member and title |
| Held book | Waits 3 days for pickup, then goes to the next person |
| Archiving and deleting | Not allowed for a title with copies on loan, or a member with books on loan |

The numbers are set in one place: `library_policy()` in `db/repeatable/R__library_settings.sql`.

## How the project is built

The repository is an [Nx](https://nx.dev) monorepo: several applications in one folder.

```text
apps/
  api/                 The API (NestJS)
    src/auth/          Sign-in, passwords, roles
    src/catalog/       Books and copies
    src/members/       Members
    src/loans/         Issue, return, renew
    src/reservations/  Holds
    src/fines/         Fines
    src/reports-admin/ Reports and staff accounts
    src/database/      Database connection
    src/common/        Input checks and error messages
    test/              API and database tests
  web/                 The web app (React)
    src/pages/         One file per screen
    src/components/    Reusable parts of screens
    src/lib/           API calls, sign-in state, helpers
    src/router.tsx     Which address shows which screen
libs/shared/           Types and input rules used by both apps
db/                    Everything about the database (see below)
docs/                  Diagram, data dictionary, design notes
scripts/db-tools.mjs   Loads demo data and rebuilds schema.sql
docker-compose.yml     The services Docker starts
```

## Database files

```text
db/
  migrations/   Create the tables (run once, in order)
  repeatable/   Rules, triggers and views (run again when edited)
  seed/         Demo data
  queries/      Course queries and the combined schema
```

[Flyway](https://flywaydb.org) applies `migrations` and then `repeatable` when you run `npm run db:up`. It remembers what it has already applied.

### Tables

There are 11 tables. See [docs/erd.mmd](docs/erd.mmd) for the diagram and [docs/data-dictionary.md](docs/data-dictionary.md) for every column.

| File in `db/migrations` | Table | What it stores |
| :--- | :--- | :--- |
| `V1__catalog.sql` | `category` | Subject areas |
| | `publisher` | Publishing companies |
| | `author` | Writers |
| | `book` | A title, not a physical item |
| | `book_author` | Which authors wrote which book |
| `V2__membership.sql` | `member` | Library members |
| | `user_account` | Sign-in email, password and role for everyone |
| `V3__inventory.sql` | `copy` | One physical item of a book, and whether it is available, loaned, reserved or lost |
| `V4__circulation.sql` | `loan` | One borrowing of one copy |
| `V5__fines.sql` | `fine` | The late fee of a loan |
| `V6__reservations.sql` | `reservation` | A member's place in the queue for a title |

How they connect: a **book** has many **copies**. A **member** borrows a copy, which creates a **loan**. A late loan gets a **fine**. When no copy is free, a member makes a **reservation** on the book.

Good to know:

- Staff and admins have no table of their own. They are `user_account` rows with a name and job title.
- A member's email is in `user_account`, not in `member`.
- Authors, books, copies and members are never really removed by the app. It sets `deleted_at`, which hides them and keeps the history.

### Rules, triggers and views

A **function** is a procedure you call. A **trigger** runs by itself when data changes. A **view** is a saved query you can read like a table.

| File in `db/repeatable` | Name | What it does |
| :--- | :--- | :--- |
| `R__library_settings.sql` | `library_policy()` | Returns the loan, fine and hold limits |
| | `library_info()` | Returns the library name |
| `R__catalog.sql` | `available_books` (view) | Each title with its authors and copy counts |
| | `trg_before_book_archive` | Stops archiving a title with copies on loan |
| `R__membership.sql` | `trg_before_member_delete` | Stops deleting a member with books on loan |
| | `member_loan_history` (view) | Every loan with book, issuer and fine |
| `R__circulation.sql` | `issue_loan()` | Lends a copy after checking account, membership, limit and copy |
| | `renew_loan()` | Extends a loan if the rules allow |
| | `trg_after_loan_insert` | Marks the copy as loaned |
| | `trg_after_loan_return` | Frees or holds the copy, and creates a fine if late |
| `R__fines.sql` | `calculate_fine()` | Works out the late fee of a loan |
| | `overdue_loans` (view) | Loans past their due date with the fee so far |
| `R__reservations.sql` | `place_reservation()` | Adds a member to the queue |
| | `expire_holds()` | Closes holds that were not picked up |
| | `trg_after_ready_hold_delete`, `trg_after_ready_hold_end` | Pass a held copy to the next person, or free it |

### Demo data and queries

| File | What it is |
| :--- | :--- |
| `db/seed/seed.sql` | Empties every table, then inserts books, members, accounts, loans, fines and reservations |
| `db/queries/queries.sql` | **Graded deliverable.** Inserts, updates, deletes, searches, joins, totals and reports, grouped by Catalog, Membership, Inventory, Circulation, Fines and Reservations |
| `db/queries/schema.sql` | All migrations and rules in one file. Generated by `npm run db:dump-schema`, so do not edit it |

`queries.sql` changes data. Run it from the top on freshly seeded data:

```bash
npm run db:seed
docker exec -i lms-postgres psql -v ON_ERROR_STOP=1 -U lms_user -d lms_db < db/queries/queries.sql
```

Use Git Bash, macOS or Linux for that second command. PowerShell does not support `<`.

## Commands and tests

| Command | What it does |
| :--- | :--- |
| `npm run db:up` | Start the database and apply new database files |
| `npm run db:seed` | Replace all data with the demo data |
| `npm run db:reset` | **Delete the database**, then create and seed it again |
| `npm run db:down` | Stop the Docker services (data is kept) |
| `npm run dev` | Start the API and web app |
| `npm run dev:all` | Start the database, API and web app |
| `npm run build` | Build everything |
| `npm run lint` | Check the code style |
| `npm run db:dump-schema` | Rebuild `db/queries/schema.sql` |
| `npm run test:db` | Test the database rules |
| `npm run test:e2e` | Test the API |
| `npm run test:web` | Test the screens |

> `test:db` and `test:e2e` replace the data in your database with the demo data.

## Making a change

- **A library rule:** edit the file in `db/repeatable`, then run `npm run db:up`. Do not copy the rule into the API.
- **A table:** add a new file in `db/migrations`, such as `V7__add_something.sql`. Do not edit a file that others have already applied.
- **An API endpoint:** edit the matching folder in `apps/api/src`, and put shared input rules in `libs/shared`.
- **A screen:** edit `apps/web/src/pages`.

Then run `npm run build` and the three test commands.

## Team division

The work is split between six people.

**Everyone together:** database design (diagram, data dictionary, tables, keys, constraints and indexes in `db/migrations`).

**Each person alone:**

| Person | Area | Database rules | Demo data and queries | API |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Accounts and platform | `R__library_settings.sql` | Staff accounts | Sign-in, staff accounts, health, policy |
| 2 | Catalog | `R__catalog.sql` | Catalog | Books |
| 3 | Inventory and reservations | `R__reservations.sql` | Inventory, Reservations | Copies, reservations |
| 4 | Membership | `R__membership.sql` | Members, Membership queries | Members |
| 5 | Circulation | `R__circulation.sql` | Loans, Circulation | Loans |
| 6 | Fines and reports | `R__fines.sql` | Fines | Fines, reports |

Each person also writes the tests for their area.

**Work together on these:**

- Returning a book touches loans, copies, reservations and fines (people 3, 5 and 6).
- Issuing a loan checks the member, the copy and any hold (people 3, 4 and 5).
- `seed.sql`, `queries.sql` and the test files are shared. Commit small changes often.

## Troubleshooting

| Problem | Fix |
| :--- | :--- |
| Flyway reports a failed validation or a missing migration | Your database was made from older files. Run `npm run db:reset`. This deletes its data |
| The demo accounts cannot sign in | Run `npm run db:seed` |
| Commands cannot connect to the database | Start Docker, then run `npm run db:up` |
| A port is already in use | Stop the other program using 3000, 4200 or 5432 |
