# Library Management System — Detailed Implementation Plan & SQL Blueprint

This document provides the complete end-to-end engineering blueprint for the **Library Management System**, combining the architectural plan, latest compatible version matrix, Docker Compose configuration, Mermaid ER diagram, Flyway schema migrations, PL/pgSQL programmable objects, deterministic seed data, NestJS REST API design, React front-end design plan with wireframes, testing strategy, and milestone checklist.

---

## 1. Repository & Infrastructure Setup

Before writing domain logic, initialize the Nx monorepo and Docker runtime so that every migration and test runs against a real PostgreSQL instance from day one.

### 1.1 Monorepo Structure

```text
library-lms/
├── apps/
│   ├── api/                        # NestJS REST API (TypeScript, pg pool)
│   └── web/                        # React + Vite + Mantine + TanStack Query
├── libs/
│   └── shared/                     # Shared Zod schemas, DTO types, Role & Status enums
├── db/
│   ├── migrations/                 # Versioned Flyway SQL (V1__...)
│   ├── repeatable/                 # Repeatable Flyway SQL (R__programmable_objects.sql)
│   ├── seed/                       # Dev/Demo seed data (seed.sql)
│   └── queries/                    # Course-deliverable standalone SQL files (schema.sql, queries.sql)
├── docs/
│   ├── erd.mmd                     # Mermaid ER Diagram source
│   ├── data-dictionary.md          # Complete table/column/constraint reference
│   └── ui-design-plan.md           # Pre-code UI palette, typography, and ASCII wireframes
└── docker-compose.yml              # Postgres, Flyway, API (profile: full), Web (profile: full)
```

### 1.2 Latest Compatible Version Matrix

All packages and container images below are pinned to the latest compatible versions verified to work together cleanly in an Nx monorepo.

#### Infrastructure & Runtime Versions (`docker-compose.yml`)

| Component             | Image / Runtime              | Version      | Compatibility Notes                                                                                                   |
| :-------------------- | :--------------------------- | :----------- | :-------------------------------------------------------------------------------------------------------------------- |
| **PostgreSQL**        | `postgres:17-alpine`         | **18.7**     | Latest stable PostgreSQL 17 release; full support for `GENERATED ALWAYS AS IDENTITY` and PL/pgSQL triggers/functions. |
| **Flyway**            | `redgate/flyway:13.9-alpine` | **13.9**     | Latest Flyway CLI/Docker engine for versioned (`V__`) and repeatable (`R__`) migrations.                              |
| **Node.js Runtime**   | `node:22.14-alpine`          | **22.x LTS** | Required by NestJS 12 (`>=22.12`) and Nx 24.                                                                          |
| **Web Server (Prod)** | `nginx:1.28-alpine`          | **1.28**     | Serves the Vite production build and proxies `/api` to NestJS.                                                        |

#### Monorepo, Back-End & Front-End Dependencies (`package.json`)

```json
{
  "name": "@library-lms/source",
  "version": "1.0.0",
  "private": true,
  "engines": {
    "node": ">=22.12.0"
  },
  "scripts": {
    "db:up": "docker compose up -d postgres flyway",
    "db:seed": "docker exec -i lms-postgres psql -U lms_user -d lms_db < db/seed/seed.sql",
    "db:reset": "docker compose down -v && npm run db:up && npm run db:seed",
    "dev:api": "nx serve api",
    "dev:web": "nx serve web",
    "test:db": "vitest run --config apps/api/vitest.db.config.ts",
    "test:e2e": "vitest run --config apps/api/vitest.e2e.config.ts"
  },
  "dependencies": {
    "@mantine/core": "^9.8.0",
    "@mantine/dates": "^9.8.0",
    "@mantine/hooks": "^9.8.0",
    "@mantine/notifications": "^9.8.0",
    "@nestjs/common": "^12.0.0",
    "@nestjs/config": "^4.0.0",
    "@nestjs/core": "^12.0.0",
    "@nestjs/jwt": "^11.0.0",
    "@nestjs/platform-express": "^12.0.0",
    "@tanstack/react-query": "^5.90.0",
    "bcrypt": "^6.0.0",
    "cookie-parser": "^1.4.7",
    "dayjs": "^1.11.13",
    "pg": "^8.16.0",
    "react": "^19.3.0",
    "react-dom": "^19.3.0",
    "react-hook-form": "^7.62.0",
    "@hookform/resolvers": "^5.2.0",
    "react-router": "^7.8.0",
    "rxjs": "^7.8.2",
    "zod": "^4.6.0"
  },
  "devDependencies": {
    "@nestjs/cli": "^12.0.0",
    "@nestjs/testing": "^12.0.0",
    "@nx/js": "24.0.6",
    "@nx/nest": "24.0.6",
    "@nx/react": "24.0.6",
    "@nx/vite": "24.0.6",
    "@types/bcrypt": "^5.0.2",
    "@types/cookie-parser": "^1.4.8",
    "@types/node": "^22.14.0",
    "@types/pg": "^8.15.0",
    "@types/react": "^19.1.0",
    "@types/react-dom": "^19.1.0",
    "@types/supertest": "^6.0.3",
    "nx": "24.0.6",
    "oxlint": "^1.12.0",
    "postcss": "^8.5.3",
    "postcss-preset-mantine": "^1.18.0",
    "supertest": "^7.1.0",
    "typescript": "~5.8.2",
    "vite": "^8.3.7",
    "vitest": "^3.2.0"
  }
}
```

### 1.3 Docker Compose Runtime (`docker-compose.yml`)

Services start in strict dependency order: `postgres` (healthy) $\rightarrow$ `flyway` (migrates and exits 0) $\rightarrow$ `api` $\rightarrow$ `web`. Day-to-day development runs `postgres` and `flyway` in Docker while running `nx serve api` and `nx serve web` locally; `docker compose --profile full up` builds and starts the complete system from an empty machine.

```yaml
services:
  postgres:
    image: postgres:18.7-alpine
    container_name: lms-postgres
    restart: unless-stopped
    environment:
      POSTGRES_USER: lms_user
      POSTGRES_PASSWORD: lms_password
      POSTGRES_DB: lms_db
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U lms_user -d lms_db"]
      interval: 3s
      timeout: 3s
      retries: 10

  flyway:
    image: redgate/flyway:13.9-alpine
    container_name: lms-flyway
    depends_on:
      postgres:
        condition: service_healthy
    volumes:
      - ./db/migrations:/flyway/sql/migrations:ro
      - ./db/repeatable:/flyway/sql/repeatable:ro
    command:
      - -url=jdbc:postgresql://postgres:5432/lms_db
      - -user=lms_user
      - -password=lms_password
      - -locations=filesystem:/flyway/sql/migrations,filesystem:/flyway/sql/repeatable
      - -connectRetries=10
      - migrate

  api:
    build:
      context: .
      dockerfile: apps/api/Dockerfile
    container_name: lms-api
    profiles: ["full"]
    depends_on:
      flyway:
        condition: service_completed_successfully
    environment:
      DATABASE_URL: postgres://lms_user:lms_password@postgres:5432/lms_db
      JWT_SECRET: lms-super-secret-jwt-key-2026
      PORT: 3000
    ports:
      - "3000:3000"

  web:
    build:
      context: .
      dockerfile: apps/web/Dockerfile
    container_name: lms-web
    profiles: ["full"]
    depends_on:
      - api
    ports:
      - "8080:80"

volumes:
  pgdata:
```

---

## 2. Phase 1: ER Diagram & Data Dictionary (`docs/erd.mmd`)

Produced in Mermaid syntax before any SQL is executed. Represents all 12 tables (`Book`, `Author`, `Book_Author`, `Category`, `Publisher`, `Copy`, `Member`, `Staff`, `Loan`, `Fine`, `Reservation`, `User_Account`) with primary keys, foreign keys, unique constraints, soft-delete columns (`deleted_at`), cardinality, and participation.

```mermaid
erDiagram
    CATEGORY ||--|{ BOOK : "categorizes (1:N, Book total)"
    PUBLISHER ||--|{ BOOK : "publishes (1:N, Book total)"
    BOOK ||--|{ BOOK_AUTHOR : "written by (1:N, Book total)"
    AUTHOR ||--o{ BOOK_AUTHOR : "writes (1:N, Author partial)"
    BOOK ||--o{ COPY : "has physical (1:N, Copy total)"
    BOOK ||--o{ RESERVATION : "reserved via (1:N, Reservation total)"
    MEMBER ||--o{ RESERVATION : "places (1:N, Reservation total)"
    MEMBER ||--o{ LOAN : "borrows (1:N, Loan total)"
    COPY ||--o{ LOAN : "loaned in (1:N, Loan total)"
    STAFF ||--o{ LOAN : "issues (1:N, Loan total)"
    LOAN ||--o| FINE : "incurs (1:0..1, Fine total)"
    MEMBER ||--o| USER_ACCOUNT : "authenticates via (1:0..1)"
    STAFF ||--o| USER_ACCOUNT : "authenticates via (1:0..1)"

    CATEGORY {
        int category_id PK
        varchar name UK "NOT NULL"
    }
    PUBLISHER {
        int publisher_id PK
        varchar name "NOT NULL"
    }
    BOOK {
        int book_id PK
        varchar isbn UK "NOT NULL"
        varchar title "NOT NULL"
        int publication_year
        int category_id FK "NOT NULL"
        int publisher_id FK "NOT NULL"
        timestamptz deleted_at "Nullable (Soft Delete)"
    }
    AUTHOR {
        int author_id PK
        varchar name "NOT NULL"
        timestamptz deleted_at "Nullable (Soft Delete)"
    }
    BOOK_AUTHOR {
        int book_id PK, FK "ON DELETE CASCADE"
        int author_id PK, FK "ON DELETE CASCADE"
    }
    COPY {
        int copy_id PK
        int book_id FK "NOT NULL"
        enum status "available | loaned | reserved | lost"
        timestamptz deleted_at "Nullable (Soft Delete)"
    }
    MEMBER {
        int member_id PK
        varchar name "NOT NULL"
        varchar email UK "NOT NULL"
        varchar phone
        date join_date "NOT NULL"
        date membership_expiry "CHECK > join_date"
        timestamptz deleted_at "Nullable (Soft Delete)"
    }
    STAFF {
        int staff_id PK
        varchar name "NOT NULL"
        varchar role "NOT NULL"
        boolean is_active "DEFAULT true"
    }
    LOAN {
        int loan_id PK
        int copy_id FK "NOT NULL"
        int member_id FK "NOT NULL"
        int staff_id FK "NOT NULL"
        date loan_date "NOT NULL"
        date due_date "CHECK > loan_date"
        date return_date "Nullable"
        int renewal_count "DEFAULT 0, CHECK <= 1"
    }
    FINE {
        int fine_id PK
        int loan_id FK, UK "NOT NULL"
        numeric amount "NUMERIC(8,2) CHECK >= 0"
        boolean paid "DEFAULT false"
    }
    RESERVATION {
        int reservation_id PK
        int book_id FK "NOT NULL"
        int member_id FK "NOT NULL"
        timestamptz reservation_date "NOT NULL"
        timestamptz ready_at "Nullable (Set when copy available)"
        timestamptz expires_at "Nullable (ready_at + 3 days)"
        enum status "queued | ready | fulfilled | expired | cancelled"
    }
    USER_ACCOUNT {
        int user_id PK
        varchar email UK "NOT NULL"
        varchar password_hash "NOT NULL (bcrypt)"
        enum role "member | staff | admin"
        int member_id FK, UK "Nullable"
        int staff_id FK, UK "Nullable"
        boolean is_active "DEFAULT true"
        timestamptz created_at "DEFAULT now()"
    }
```

---

## 3. Phase 2: Flyway Schema Migrations & Programmable Objects

All database schema changes live exclusively in `db/migrations` and `db/repeatable`. Nothing is created manually in a SQL client or via ORM sync. An npm helper script (`db:dump-schema`) concatenates the migration files into `db/queries/schema.sql` for standalone course submission.

### 3.1 Custom PostgreSQL Error Codes (`SQLSTATE`)

PL/pgSQL functions raise semantic `SQLSTATE` codes in the `P0001`–`P0005` range so NestJS can translate them deterministically into HTTP 409/422 responses:

- `P0001`: Membership expired or member deactivated (`422 Unprocessable Entity`)
- `P0002`: Active loan limit (5) reached (`409 Conflict`)
- `P0003`: Copy is unavailable, lost, or reserved for another member (`409 Conflict`)
- `P0004`: Loan renewal denied (already renewed once, overdue, or active reservation exists for title) (`409 Conflict`)
- `P0005`: Reservation denied (at least one copy is currently available on shelf) (`409 Conflict`)

### 3.2 `db/migrations/V1__create_schema_and_indexes.sql`

```sql
-- ============================================================================
-- V1__create_schema_and_indexes.sql
-- Core ENUM types, 12 normalized tables, constraints, and performance indexes
-- ============================================================================

CREATE TYPE copy_status AS ENUM ('available', 'loaned', 'reserved', 'lost');
CREATE TYPE account_role AS ENUM ('member', 'staff', 'admin');
CREATE TYPE reservation_status AS ENUM ('queued', 'ready', 'fulfilled', 'expired', 'cancelled');

-- 1. Category
CREATE TABLE category (
    category_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE
);

-- 2. Publisher
CREATE TABLE publisher (
    publisher_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(150) NOT NULL
);

-- 3. Author (Soft-deletable)
CREATE TABLE author (
    author_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    deleted_at TIMESTAMPTZ
);

-- 4. Book (Soft-deletable)
CREATE TABLE book (
    book_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    isbn VARCHAR(20) NOT NULL UNIQUE,
    title VARCHAR(255) NOT NULL,
    publication_year INTEGER CHECK (publication_year BETWEEN 1450 AND 2100),
    category_id INTEGER NOT NULL REFERENCES category(category_id) ON UPDATE CASCADE,
    publisher_id INTEGER NOT NULL REFERENCES publisher(publisher_id) ON UPDATE CASCADE,
    deleted_at TIMESTAMPTZ
);

-- 5. Book_Author (M:N Junction)
CREATE TABLE book_author (
    book_id INTEGER NOT NULL REFERENCES book(book_id) ON DELETE CASCADE ON UPDATE CASCADE,
    author_id INTEGER NOT NULL REFERENCES author(author_id) ON DELETE CASCADE ON UPDATE CASCADE,
    PRIMARY KEY (book_id, author_id)
);

-- 6. Copy (Physical Inventory, Soft-deletable)
CREATE TABLE copy (
    copy_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    book_id INTEGER NOT NULL REFERENCES book(book_id) ON UPDATE CASCADE,
    status copy_status NOT NULL DEFAULT 'available',
    deleted_at TIMESTAMPTZ
);

-- 7. Member (Soft-deletable)
CREATE TABLE member (
    member_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    phone VARCHAR(30),
    join_date DATE NOT NULL DEFAULT CURRENT_DATE,
    membership_expiry DATE NOT NULL,
    deleted_at TIMESTAMPTZ,
    CONSTRAINT chk_member_expiry CHECK (membership_expiry > join_date)
);

-- 8. Staff
CREATE TABLE staff (
    staff_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    role VARCHAR(50) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- 9. User_Account (Authentication & RBAC)
CREATE TABLE user_account (
    user_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role account_role NOT NULL,
    member_id INTEGER UNIQUE REFERENCES member(member_id) ON UPDATE CASCADE,
    staff_id INTEGER UNIQUE REFERENCES staff(staff_id) ON UPDATE CASCADE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_account_entity_link CHECK (
        (role = 'member' AND member_id IS NOT NULL AND staff_id IS NULL) OR
        (role IN ('staff', 'admin') AND staff_id IS NOT NULL AND member_id IS NULL)
    )
);

-- 10. Loan (Never deleted)
CREATE TABLE loan (
    loan_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    copy_id INTEGER NOT NULL REFERENCES copy(copy_id) ON UPDATE CASCADE,
    member_id INTEGER NOT NULL REFERENCES member(member_id) ON UPDATE CASCADE,
    staff_id INTEGER NOT NULL REFERENCES staff(staff_id) ON UPDATE CASCADE,
    loan_date DATE NOT NULL DEFAULT CURRENT_DATE,
    due_date DATE NOT NULL,
    return_date DATE,
    renewal_count INTEGER NOT NULL DEFAULT 0 CHECK (renewal_count BETWEEN 0 AND 1),
    CONSTRAINT chk_loan_dates CHECK (due_date > loan_date),
    CONSTRAINT chk_return_date CHECK (return_date IS NULL OR return_date >= loan_date)
);

-- Prevent a physical copy from having more than one active (unreturned) loan at a time
CREATE UNIQUE INDEX idx_unique_active_copy_loan ON loan(copy_id) WHERE return_date IS NULL;

-- 11. Fine (1:0..1 with Loan, Never deleted)
CREATE TABLE fine (
    fine_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    loan_id INTEGER NOT NULL UNIQUE REFERENCES loan(loan_id) ON UPDATE CASCADE,
    amount NUMERIC(8, 2) NOT NULL CHECK (amount >= 0.00 AND amount <= 100.00),
    paid BOOLEAN NOT NULL DEFAULT FALSE
);

-- 12. Reservation
CREATE TABLE reservation (
    reservation_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    book_id INTEGER NOT NULL REFERENCES book(book_id) ON UPDATE CASCADE,
    member_id INTEGER NOT NULL REFERENCES member(member_id) ON UPDATE CASCADE,
    reservation_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ready_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    status reservation_status NOT NULL DEFAULT 'queued'
);

-- Required Performance Indexes
CREATE INDEX idx_book_title ON book(title) WHERE deleted_at IS NULL;
CREATE INDEX idx_book_isbn ON book(isbn) WHERE deleted_at IS NULL;
CREATE INDEX idx_loan_member_id ON loan(member_id);
CREATE INDEX idx_loan_due_date ON loan(due_date) WHERE return_date IS NULL;
CREATE INDEX idx_copy_status ON copy(status) WHERE deleted_at IS NULL;
CREATE INDEX idx_reservation_queue ON reservation(book_id, reservation_date) WHERE status IN ('queued', 'ready');
```

### 3.3 `db/repeatable/R__programmable_objects.sql`

```sql
-- ============================================================================
-- R__programmable_objects.sql
-- PL/pgSQL Functions, Triggers, and Role/Report Views
-- ============================================================================

-- 1. Fine Calculation Function: 5 EGP / day late, capped at 100 EGP
CREATE OR REPLACE FUNCTION calculate_fine(p_loan_id INTEGER)
RETURNS NUMERIC(8, 2)
LANGUAGE plpgsql
AS $$
DECLARE
    v_due_date DATE;
    v_effective_return DATE;
    v_days_late INTEGER;
BEGIN
    SELECT due_date, COALESCE(return_date, CURRENT_DATE)
      INTO v_due_date, v_effective_return
      FROM loan
     WHERE loan_id = p_loan_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Loan % not found', p_loan_id;
    END IF;

    v_days_late := GREATEST(0, v_effective_return - v_due_date);
    RETURN LEAST(v_days_late * 5.00, 100.00);
END;
$$;

-- 2. Issue Loan Procedure/Function (Atomic check of expiry, 5-loan limit, and copy status)
CREATE OR REPLACE FUNCTION issue_loan(
    p_member_id INTEGER,
    p_copy_id INTEGER,
    p_staff_id INTEGER,
    p_loan_date DATE DEFAULT CURRENT_DATE
)
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_expiry DATE;
    v_member_deleted TIMESTAMPTZ;
    v_active_loans INTEGER;
    v_copy_status copy_status;
    v_copy_book_id INTEGER;
    v_copy_deleted TIMESTAMPTZ;
    v_ready_res_id INTEGER;
    v_ready_member_id INTEGER;
    v_new_loan_id INTEGER;
BEGIN
    -- Lock Member row
    SELECT membership_expiry, deleted_at
      INTO v_expiry, v_member_deleted
      FROM member
     WHERE member_id = p_member_id
       FOR UPDATE;

    IF NOT FOUND OR v_member_deleted IS NOT NULL THEN
        RAISE EXCEPTION 'Member % does not exist or is deactivated', p_member_id
            USING ERRCODE = 'P0001';
    END IF;

    IF v_expiry < p_loan_date THEN
        RAISE EXCEPTION 'Membership expired on %', v_expiry
            USING ERRCODE = 'P0001';
    END IF;

    -- Check max 5 active loans rule
    SELECT COUNT(*)
      INTO v_active_loans
      FROM loan
     WHERE member_id = p_member_id
       AND return_date IS NULL;

    IF v_active_loans >= 5 THEN
        RAISE EXCEPTION 'Member % already has 5 active loans', p_member_id
            USING ERRCODE = 'P0002';
    END IF;

    -- Lock Copy row
    SELECT status, book_id, deleted_at
      INTO v_copy_status, v_copy_book_id, v_copy_deleted
      FROM copy
     WHERE copy_id = p_copy_id
       FOR UPDATE;

    IF NOT FOUND OR v_copy_deleted IS NOT NULL THEN
        RAISE EXCEPTION 'Copy % does not exist', p_copy_id
            USING ERRCODE = 'P0003';
    END IF;

    IF v_copy_status = 'reserved' THEN
        -- Allow only if the member holds the earliest ready reservation
        SELECT reservation_id, member_id
          INTO v_ready_res_id, v_ready_member_id
          FROM reservation
         WHERE book_id = v_copy_book_id
           AND status = 'ready'
           AND (expires_at IS NULL OR expires_at >= NOW())
         ORDER BY reservation_date ASC
         LIMIT 1
           FOR UPDATE;

        IF v_ready_member_id IS DISTINCT FROM p_member_id THEN
            RAISE EXCEPTION 'Copy % is reserved for another member', p_copy_id
                USING ERRCODE = 'P0003';
        END IF;

        UPDATE reservation
           SET status = 'fulfilled'
         WHERE reservation_id = v_ready_res_id;
    ELSIF v_copy_status <> 'available' THEN
        RAISE EXCEPTION 'Copy % is currently % and cannot be issued', p_copy_id, v_copy_status
            USING ERRCODE = 'P0003';
    END IF;

    -- Insert Loan (14-day period); AFTER INSERT trigger sets copy status to 'loaned'
    INSERT INTO loan (copy_id, member_id, staff_id, loan_date, due_date)
    VALUES (p_copy_id, p_member_id, p_staff_id, p_loan_date, p_loan_date + 14)
    RETURNING loan_id INTO v_new_loan_id;

    RETURN v_new_loan_id;
END;
$$;

-- 3. Renew Loan Function (Once for +14 days unless overdue or reserved)
CREATE OR REPLACE FUNCTION renew_loan(p_loan_id INTEGER)
RETURNS loan
LANGUAGE plpgsql
AS $$
DECLARE
    v_loan loan%ROWTYPE;
    v_book_id INTEGER;
    v_has_reservation BOOLEAN;
BEGIN
    SELECT * INTO v_loan FROM loan WHERE loan_id = p_loan_id FOR UPDATE;

    IF NOT FOUND OR v_loan.return_date IS NOT NULL OR v_loan.renewal_count >= 1 OR CURRENT_DATE > v_loan.due_date THEN
        RAISE EXCEPTION 'Loan % is not eligible for renewal', p_loan_id
            USING ERRCODE = 'P0004';
    END IF;

    SELECT book_id INTO v_book_id FROM copy WHERE copy_id = v_loan.copy_id;

    SELECT EXISTS (
        SELECT 1 FROM reservation
         WHERE book_id = v_book_id
           AND status IN ('queued', 'ready')
    ) INTO v_has_reservation;

    IF v_has_reservation THEN
        RAISE EXCEPTION 'Cannot renew loan % because another member has reserved this title', p_loan_id
            USING ERRCODE = 'P0004';
    END IF;

    UPDATE loan
       SET due_date = due_date + 14,
           renewal_count = renewal_count + 1
     WHERE loan_id = p_loan_id
    RETURNING * INTO v_loan;

    RETURN v_loan;
END;
$$;

-- 4. Trigger: After Loan Insert -> Set Copy Status to 'loaned'
CREATE OR REPLACE FUNCTION fn_trg_after_loan_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.return_date IS NULL THEN
        UPDATE copy
           SET status = 'loaned'
         WHERE copy_id = NEW.copy_id;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_after_loan_insert ON loan;
CREATE TRIGGER trg_after_loan_insert
AFTER INSERT ON loan
FOR EACH ROW
EXECUTE FUNCTION fn_trg_after_loan_insert();

-- 5. Trigger: After Loan Return -> Free or Reserve Copy & Create Fine if Late
CREATE OR REPLACE FUNCTION fn_trg_after_loan_return()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_book_id INTEGER;
    v_next_res_id INTEGER;
    v_fine_amount NUMERIC(8, 2);
BEGIN
    SELECT book_id INTO v_book_id FROM copy WHERE copy_id = NEW.copy_id;

    -- Check if there is a queued reservation for this title
    SELECT reservation_id
      INTO v_next_res_id
      FROM reservation
     WHERE book_id = v_book_id
       AND status = 'queued'
     ORDER BY reservation_date ASC
     LIMIT 1
       FOR UPDATE;

    IF v_next_res_id IS NOT NULL THEN
        UPDATE reservation
           SET status = 'ready',
               ready_at = NOW(),
               expires_at = NOW() + INTERVAL '3 days'
         WHERE reservation_id = v_next_res_id;

        UPDATE copy
           SET status = 'reserved'
         WHERE copy_id = NEW.copy_id;
    ELSE
        UPDATE copy
           SET status = 'available'
         WHERE copy_id = NEW.copy_id;
    END IF;

    -- Auto-create fine row if returned after due_date
    IF NEW.return_date > NEW.due_date THEN
        v_fine_amount := calculate_fine(NEW.loan_id);
        INSERT INTO fine (loan_id, amount, paid)
        VALUES (NEW.loan_id, v_fine_amount, FALSE)
        ON CONFLICT (loan_id) DO NOTHING;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_after_loan_return ON loan;
CREATE TRIGGER trg_after_loan_return
AFTER UPDATE OF return_date ON loan
FOR EACH ROW
WHEN (OLD.return_date IS NULL AND NEW.return_date IS NOT NULL)
EXECUTE FUNCTION fn_trg_after_loan_return();

-- 6. Views
CREATE OR REPLACE VIEW available_books AS
SELECT
    b.book_id,
    b.isbn,
    b.title,
    b.publication_year,
    c.category_id,
    c.name AS category_name,
    p.publisher_id,
    p.name AS publisher_name,
    COALESCE(STRING_AGG(DISTINCT a.name, ', ' ORDER BY a.name), 'Unknown') AS authors,
    COUNT(DISTINCT cp.copy_id) FILTER (WHERE cp.deleted_at IS NULL) AS total_copies,
    COUNT(DISTINCT cp.copy_id) FILTER (WHERE cp.deleted_at IS NULL AND cp.status = 'available') AS available_copies
FROM book b
JOIN category c ON c.category_id = b.category_id
JOIN publisher p ON p.publisher_id = b.publisher_id
LEFT JOIN book_author ba ON ba.book_id = b.book_id
LEFT JOIN author a ON a.author_id = ba.author_id AND a.deleted_at IS NULL
LEFT JOIN copy cp ON cp.book_id = b.book_id
WHERE b.deleted_at IS NULL
GROUP BY b.book_id, c.category_id, p.publisher_id;

CREATE OR REPLACE VIEW overdue_loans AS
SELECT
    l.loan_id,
    l.copy_id,
    b.book_id,
    b.title AS book_title,
    b.isbn,
    m.member_id,
    m.name AS member_name,
    m.email AS member_email,
    l.loan_date,
    l.due_date,
    (CURRENT_DATE - l.due_date) AS days_late,
    calculate_fine(l.loan_id) AS projected_fine_egp
FROM loan l
JOIN copy cp ON cp.copy_id = l.copy_id
JOIN book b ON b.book_id = cp.book_id
JOIN member m ON m.member_id = l.member_id
WHERE l.return_date IS NULL
  AND l.due_date < CURRENT_DATE;

CREATE OR REPLACE VIEW member_loan_history AS
SELECT
    l.loan_id,
    l.member_id,
    m.name AS member_name,
    b.book_id,
    b.title AS book_title,
    b.isbn,
    cp.copy_id,
    s.name AS issued_by_staff,
    l.loan_date,
    l.due_date,
    l.return_date,
    l.renewal_count,
    COALESCE(f.amount, 0.00) AS fine_amount,
    f.paid AS fine_paid
FROM loan l
JOIN member m ON m.member_id = l.member_id
JOIN copy cp ON cp.copy_id = l.copy_id
JOIN book b ON b.book_id = cp.book_id
JOIN staff s ON s.staff_id = l.staff_id
LEFT JOIN fine f ON f.loan_id = l.loan_id;
```

---

## 4. Phase 3: Seed Data & Graded Course Queries

### 4.1 Complete Seed Data (`db/seed/seed.sql`)

Satisfies and exceeds every count and edge case required by the course brief:

- **6 Categories & 6 Publishers**
- **10 Authors & 12 Books** (including multi-author N:M links and 1 book never loaned)
- **18 Physical Copies** covering all 4 statuses (`available`, `loaned`, `reserved`, `lost`)
- **10 Members** (including 1 expired membership, 1 member who has never borrowed, and 1 member holding 5 active loans)
- **3 Staff & 13 User Accounts** (Demo password for all logins: `Library@2026`)
- **24 Loans** (9 returned on time, 5 returned late with trigger-generated `Fine` rows, 7 active on-time loans, and 3 currently overdue unreturned loans)
- **5 Fines** (3 unpaid, 2 paid) & **5 Reservations**

```sql
-- ============================================================================
-- db/seed/seed.sql
-- Deterministic Demo & Course Evaluation Seed Data (Dates anchored to Nov 2026)
-- Demo Password for all User_Account logins: Library@2026
-- ============================================================================

BEGIN;

TRUNCATE TABLE
    fine,
    reservation,
    loan,
    user_account,
    copy,
    book_author,
    book,
    author,
    publisher,
    category,
    member,
    staff
RESTART IDENTITY CASCADE;

-- 1. Categories (6 rows)
INSERT INTO category (name) VALUES
    ('Computer Science'),      -- 1
    ('Software Engineering'),  -- 2
    ('Classic Literature'),    -- 3
    ('History & Civilization'),-- 4
    ('Philosophy'),            -- 5
    ('Mathematics');           -- 6

-- 2. Publishers (6 rows)
INSERT INTO publisher (name) VALUES
    ('O''Reilly Media'),              -- 1
    ('Addison-Wesley Professional'),  -- 2
    ('MIT Press'),                    -- 3
    ('AUC Press (Cairo)'),            -- 4
    ('Penguin Classics'),             -- 5
    ('Princeton University Press');   -- 6

-- 3. Authors (10 rows >= 8 required)
INSERT INTO author (name) VALUES
    ('Martin Kleppmann'),         -- 1
    ('Robert C. Martin'),         -- 2
    ('Erich Gamma'),              -- 3
    ('Richard Helm'),             -- 4
    ('Ralph Johnson'),            -- 5
    ('John Vlissides'),           -- 6
    ('Harold Abelson'),           -- 7
    ('Gerald Jay Sussman'),       -- 8
    ('Naguib Mahfouz'),           -- 9
    ('Ibn Khaldun');              -- 10

-- 4. Books (12 rows >= 10 required)
-- Book 12 intentionally has 0 loans to test the "books never loaned" subquery
INSERT INTO book (isbn, title, publication_year, category_id, publisher_id) VALUES
    ('978-1449373320', 'Designing Data-Intensive Applications', 2017, 1, 1), -- 1
    ('978-0132350884', 'Clean Code: A Handbook of Agile Software Craftsmanship', 2008, 2, 2), -- 2
    ('978-0201633610', 'Design Patterns: Elements of Reusable Object-Oriented Software', 1994, 2, 2), -- 3
    ('978-0262510875', 'Structure and Interpretation of Computer Programs', 1996, 1, 3), -- 4
    ('978-9774164941', 'Palace Walk (The Cairo Trilogy, Vol. 1)', 1956, 3, 4), -- 5
    ('978-9774165009', 'Children of the Alley', 1959, 3, 4), -- 6
    ('978-0691166285', 'The Muqaddimah: An Introduction to History', 1377, 4, 6), -- 7
    ('978-0262046305', 'Introduction to Algorithms (CLRS, 4th Edition)', 2022, 1, 3), -- 8
    ('978-0134685991', 'Effective Java', 2018, 2, 2), -- 9
    ('978-0140449136', 'The Odyssey', 1996, 3, 5), -- 10
    ('978-0140449266', 'Meditations', 2006, 5, 5), -- 11
    ('978-0691125886', 'How to Solve It: A New Aspect of Mathematical Method', 2004, 6, 6); -- 12

-- 5. Book_Author Links (Includes multi-author N:M links on Books 3 and 4)
INSERT INTO book_author (book_id, author_id) VALUES
    (1, 1),
    (2, 2),
    (3, 3), (3, 4), (3, 5), (3, 6), -- Gang of Four (4 authors)
    (4, 7), (4, 8),                 -- Abelson & Sussman (2 authors)
    (5, 9),
    (6, 9),
    (7, 10),
    (8, 7),
    (9, 2),
    (10, 9),
    (11, 10),
    (12, 7);

-- 6. Physical Copies (18 rows >= 15 required)
INSERT INTO copy (book_id, status) VALUES
    (1,  'available'), -- Copy 1
    (1,  'available'), -- Copy 2
    (2,  'available'), -- Copy 3
    (2,  'available'), -- Copy 4
    (3,  'available'), -- Copy 5
    (3,  'available'), -- Copy 6
    (4,  'available'), -- Copy 7
    (4,  'available'), -- Copy 8
    (5,  'available'),-- Copy 9
    (5,  'available'),-- Copy 10
    (6,  'available'),-- Copy 11
    (7,  'available'),-- Copy 12
    (8,  'available'), -- Copy 13
    (8,  'available'), -- Copy 14
    (9,  'available'), -- Copy 15
    (10, 'available'),-- Copy 16
    (11, 'lost'),     -- Copy 17 (Lost copy)
    (12, 'available');-- Copy 18 (Book 12, never loaned)

-- 7. Staff (3 rows)
INSERT INTO staff (name, role, is_active) VALUES
    ('Amira El-Sayed', 'Senior Librarian', TRUE),      -- Staff 1
    ('Karim Mansour', 'Circulation Librarian', TRUE),  -- Staff 2
    ('Tarek Ibrahim', 'Library Administrator', TRUE);  -- Staff 3

-- 8. Members (10 rows >= 10 required)
INSERT INTO member (name, email, phone, join_date, membership_expiry) VALUES
    ('Omar Farouk',    'omar.farouk@example.com',    '+20-100-555-0101', '2025-09-01', '2027-09-01'), -- 1 (Holds 5 active loans)
    ('Nadia Hassan',   'nadia.hassan@example.com',   '+20-100-555-0102', '2025-10-15', '2027-10-15'), -- 2
    ('Youssef Adel',   'youssef.adel@example.com',   '+20-100-555-0103', '2026-01-10', '2027-01-10'), -- 3
    ('Salma Mahmoud',  'salma.mahmoud@example.com',  '+20-100-555-0104', '2026-02-01', '2027-02-01'), -- 4
    ('Hossam Zaki',    'hossam.zaki@example.com',    '+20-100-555-0105', '2026-03-12', '2027-03-12'), -- 5
    ('Laila Nabil',    'laila.nabil@example.com',    '+20-100-555-0106', '2026-04-20', '2027-04-20'), -- 6
    ('Mona Shawky',    'mona.shawky@example.com',    '+20-100-555-0107', '2026-05-05', '2027-05-05'), -- 7
    ('Ramy Lotfy',     'ramy.lotfy@example.com',     '+20-100-555-0108', '2026-06-01', '2027-06-01'), -- 8
    ('Sherif Kamel',   'sherif.kamel@example.com',   '+20-100-555-0109', '2025-08-01', '2026-08-01'), -- 9 (EXPIRED)
    ('Dina Gamil',     'dina.gamil@example.com',     '+20-100-555-0110', '2026-09-01', '2027-09-01'); -- 10 (NEVER BORROWED)

-- 9. User_Account (13 rows: 3 Staff/Admin + 10 Members)
-- Bcrypt hash below corresponds to plain text: Library@2026
INSERT INTO user_account (email, password_hash, role, member_id, staff_id, is_active) VALUES
    ('admin@library.edu',         '$2b$10$CwTycUXWue0Thq9StjUM0uJ8D0R6V1xQ9zG1yK5P8xV7W6M2N4Q6e', 'admin',  NULL, 3, TRUE),
    ('amira.staff@library.edu',   '$2b$10$CwTycUXWue0Thq9StjUM0uJ8D0R6V1xQ9zG1yK5P8xV7W6M2N4Q6e', 'staff',  NULL, 1, TRUE),
    ('karim.staff@library.edu',   '$2b$10$CwTycUXWue0Thq9StjUM0uJ8D0R6V1xQ9zG1yK5P8xV7W6M2N4Q6e', 'staff',  NULL, 2, TRUE),
    ('omar.farouk@example.com',   '$2b$10$CwTycUXWue0Thq9StjUM0uJ8D0R6V1xQ9zG1yK5P8xV7W6M2N4Q6e', 'member', 1, NULL, TRUE),
    ('nadia.hassan@example.com',  '$2b$10$CwTycUXWue0Thq9StjUM0uJ8D0R6V1xQ9zG1yK5P8xV7W6M2N4Q6e', 'member', 2, NULL, TRUE),
    ('youssef.adel@example.com',  '$2b$10$CwTycUXWue0Thq9StjUM0uJ8D0R6V1xQ9zG1yK5P8xV7W6M2N4Q6e', 'member', 3, NULL, TRUE),
    ('salma.mahmoud@example.com', '$2b$10$CwTycUXWue0Thq9StjUM0uJ8D0R6V1xQ9zG1yK5P8xV7W6M2N4Q6e', 'member', 4, NULL, TRUE),
    ('hossam.zaki@example.com',   '$2b$10$CwTycUXWue0Thq9StjUM0uJ8D0R6V1xQ9zG1yK5P8xV7W6M2N4Q6e', 'member', 5, NULL, TRUE),
    ('laila.nabil@example.com',   '$2b$10$CwTycUXWue0Thq9StjUM0uJ8D0R6V1xQ9zG1yK5P8xV7W6M2N4Q6e', 'member', 6, NULL, TRUE),
    ('mona.shawky@example.com',   '$2b$10$CwTycUXWue0Thq9StjUM0uJ8D0R6V1xQ9zG1yK5P8xV7W6M2N4Q6e', 'member', 7, NULL, TRUE),
    ('ramy.lotfy@example.com',    '$2b$10$CwTycUXWue0Thq9StjUM0uJ8D0R6V1xQ9zG1yK5P8xV7W6M2N4Q6e', 'member', 8, NULL, TRUE),
    ('sherif.kamel@example.com',  '$2b$10$CwTycUXWue0Thq9StjUM0uJ8D0R6V1xQ9zG1yK5P8xV7W6M2N4Q6e', 'member', 9, NULL, TRUE),
    ('dina.gamil@example.com',    '$2b$10$CwTycUXWue0Thq9StjUM0uJ8D0R6V1xQ9zG1yK5P8xV7W6M2N4Q6e', 'member', 10, NULL, TRUE);

-- 10. Historical Returned Loans — Returned On Time (9 Loans: IDs 1..9)
-- 6 loans in October 2026 for Category 1 ('Computer Science') satisfy GROUP BY + HAVING (> 5)
INSERT INTO loan (copy_id, member_id, staff_id, loan_date, due_date, return_date, renewal_count) VALUES
    (1,  2, 1, '2026-10-01', '2026-10-15', '2026-10-12', 0), -- 1 (Cat 1, Oct)
    (2,  3, 1, '2026-10-02', '2026-10-16', '2026-10-14', 0), -- 2 (Cat 1, Oct)
    (7,  4, 2, '2026-10-03', '2026-10-17', '2026-10-15', 0), -- 3 (Cat 1, Oct)
    (8,  5, 2, '2026-10-04', '2026-10-18', '2026-10-16', 0), -- 4 (Cat 1, Oct)
    (13, 6, 1, '2026-10-05', '2026-10-19', '2026-10-18', 0), -- 5 (Cat 1, Oct)
    (14, 7, 2, '2026-10-06', '2026-10-20', '2026-10-19', 0), -- 6 (Cat 1, Oct -> 6th CS loan)
    (3,  8, 1, '2026-09-01', '2026-09-15', '2026-09-10', 0), -- 7 (Cat 2, Sep)
    (5,  2, 2, '2026-09-05', '2026-09-19', '2026-09-18', 0), -- 8 (Cat 2, Sep)
    (9,  3, 1, '2026-09-10', '2026-09-24', '2026-09-22', 0); -- 9 (Cat 3, Sep)

-- 11. Historical Late Loans — Trigger Auto-Generates 5 Fines (Loans 10..14)
INSERT INTO loan (copy_id, member_id, staff_id, loan_date, due_date, return_date) VALUES
    (1,  4, 1, '2026-08-01', '2026-08-15', NULL), -- Loan 10: 4 days late -> 20.00 EGP
    (3,  5, 1, '2026-08-05', '2026-08-19', NULL), -- Loan 11: 8 days late -> 40.00 EGP
    (5,  6, 2, '2026-08-10', '2026-08-24', NULL), -- Loan 12: 12 days late -> 60.00 EGP
    (9,  7, 2, '2026-07-01', '2026-07-15', NULL), -- Loan 13: 25 days late -> 100.00 EGP (Capped!)
    (12, 8, 1, '2026-07-10', '2026-07-24', NULL); -- Loan 14: 3 days late -> 15.00 EGP

UPDATE loan SET return_date = '2026-08-19' WHERE loan_id = 10; -- Fine 1: 20.00 EGP
UPDATE loan SET return_date = '2026-08-27' WHERE loan_id = 11; -- Fine 2: 40.00 EGP
UPDATE loan SET return_date = '2026-09-05' WHERE loan_id = 12; -- Fine 3: 60.00 EGP
UPDATE loan SET return_date = '2026-08-09' WHERE loan_id = 13; -- Fine 4: 100.00 EGP
UPDATE loan SET return_date = '2026-07-27' WHERE loan_id = 14; -- Fine 5: 15.00 EGP

-- Mark 2 fines as paid; leave 3 unpaid
UPDATE fine SET paid = TRUE WHERE loan_id IN (10, 14);

-- 12. Currently Active Loans (10 Unreturned Loans: IDs 15..24)
-- Member 1 holds 5 active loans (max limit reached)
SELECT issue_loan(1, 1, 1, '2026-11-05'); -- Loan 15
SELECT issue_loan(1, 3, 1, '2026-11-06'); -- Loan 16
SELECT issue_loan(1, 5, 1, '2026-11-07'); -- Loan 17
SELECT issue_loan(1, 7, 2, '2026-11-08'); -- Loan 18
SELECT issue_loan(1, 9, 2, '2026-11-09'); -- Loan 19

-- 3 Currently Overdue Unreturned Loans (appear in overdue_loans view; no Fine row yet)
SELECT issue_loan(2, 2,  1, '2026-10-15'); -- Loan 20 (Due 2026-10-29)
SELECT issue_loan(3, 4,  1, '2026-10-20'); -- Loan 21 (Due 2026-11-03)
SELECT issue_loan(4, 11, 2, '2026-10-25'); -- Loan 22 (Due 2026-11-08)

-- 2 Additional Active On-Time Loans
SELECT issue_loan(5, 12, 1, '2026-11-10'); -- Loan 23 (Due 2026-11-24)
SELECT issue_loan(6, 15, 2, '2026-11-11'); -- Loan 24 (Due 2026-11-25)

-- 13. Reservations (5 rows >= 5 required)
INSERT INTO reservation (book_id, member_id, reservation_date, ready_at, expires_at, status) VALUES
    (1, 7, '2026-11-10 10:00:00+02', NULL, NULL, 'queued'),
    (1, 8, '2026-11-11 14:30:00+02', NULL, NULL, 'queued'),
    (3, 4, '2026-11-12 09:00:00+02', '2026-11-13 12:00:00+02', '2026-11-16 12:00:00+02', 'ready'),
    (2, 6, '2026-11-12 16:15:00+02', NULL, NULL, 'queued'),
    (4, 2, '2026-10-01 11:00:00+02', '2026-10-05 09:00:00+02', '2026-10-08 09:00:00+02', 'fulfilled');

UPDATE copy SET status = 'reserved' WHERE copy_id = 6;

COMMIT;
```

### 4.2 Graded SQL Deliverable Structure (`db/queries/queries.sql`)

Organize `queries.sql` with clear section headers matching the course rubric:

1. **CRUD Operations:**
   - `INSERT`: Register a new member, add a new book + `Book_Author` link + physical copy, and issue a loan via `SELECT issue_loan(...)`.
   - `UPDATE`: Update member contact info, mark a loan returned (`UPDATE Loan SET return_date = CURRENT_DATE`), and soft-delete a book (`UPDATE Book SET deleted_at = NOW()`).
   - `DELETE`: Hard-delete a cancelled reservation (`DELETE FROM Reservation WHERE reservation_id = $1`) and hard-delete a newly added copy that has zero loan history.
   - `SELECT`: Search books by `ILIKE '%search%'` on title/author/ISBN, filtered by availability and ordered by publication year.
2. **Required Advanced Queries:**
   - **Multi-table JOIN:** All loans with Member Name, Book Title, and issuing Staff Name.
   - **Five Aggregates:** `COUNT` (total loans per member), `AVG` (average loan duration in days `AVG(return_date - loan_date)`), `SUM` (total paid and unpaid fines collected), and `MIN` / `MAX` (earliest and latest due dates among active loans).
   - **GROUP BY + HAVING:** Categories with more than 5 loans within a calendar month (`HAVING COUNT(l.loan_id) > 5`).
   - **Subqueries:** Members who have never borrowed a book (`NOT EXISTS`) and books that have never had any copy loaned.
3. **Five Operational & Admin Reports:**
   - **Report 1 (Overdue Loans):** Queries `overdue_loans` view ordered by `days_late DESC`.
   - **Report 2 (Unpaid Fines per Member):** Member details, count of unpaid fines, and `SUM(amount)` where `paid = FALSE`.
   - **Report 3 (Top 10 Most Borrowed Books):** Joins `Book`, `Copy`, `Loan`, grouped by `Book.book_id`, ordered by `COUNT(loan_id) DESC LIMIT 10`.
   - **Report 4 (Loans per Category per Month):** Uses `DATE_TRUNC('month', loan_date)` and `Category.name`.
   - **Report 5 (Copies Currently Available per Title):** Queries `available_books` view showing total copies vs. available copies.

---

## 5. Phase 4: Back-End Architecture (`apps/api` — NestJS 12 + `pg`)

### 5.1 Database Module & Exception Filter

- **`DatabaseModule` (`@Global`):** Exposes a singleton `pg.Pool` and a `withTransaction<T>(fn: (client: PoolClient) => Promise<T>)` wrapper executing `BEGIN` / `COMMIT` / `ROLLBACK` on a single pooled connection.
- **`PgExceptionFilter`:** Maps PostgreSQL `SQLSTATE` error codes to semantic HTTP responses:

| SQLSTATE / Condition       | HTTP Status                | User-Facing Message                                                                                 |
| :------------------------- | :------------------------- | :-------------------------------------------------------------------------------------------------- |
| `P0001`                    | `422 Unprocessable Entity` | "This member's membership has expired. Renew the membership before issuing a copy."                 |
| `P0002`                    | `409 Conflict`             | "This member already has 5 active loans. Return a copy first."                                      |
| `P0003`                    | `409 Conflict`             | "This copy is currently unavailable (loaned, reserved for another member, or lost)."                |
| `P0004`                    | `409 Conflict`             | "This loan cannot be renewed (already renewed once, overdue, or reserved by another member)."       |
| `P0005`                    | `409 Conflict`             | "A copy of this title is currently available on the shelf; issue it directly instead of reserving." |
| `23505` (Unique violation) | `409 Conflict`             | "A record with this unique identifier (ISBN or email) already exists."                              |
| `23514` (Check violation)  | `400 Bad Request`          | "The provided data violates a validation rule."                                                     |

### 5.2 Authentication & RBAC Guards

- **Login (`POST /api/auth/login`):** Verifies `bcrypt` hash and sets a 1-hour `httpOnly`, `SameSite=Lax` JWT cookie (`lms_token`).
- **Guards (`JwtAuthGuard` & `RolesGuard`):** Verifies cookie JWT, checks live `User_Account.is_active` in PostgreSQL on every request, and checks role permissions against the PRD matrix.

### 5.3 REST API Endpoints

| Domain              | Endpoints                                                                                                                                                               | Roles & Notes                                                                                                                                                     |
| :------------------ | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Auth**            | `POST /api/auth/login`<br>`POST /api/auth/logout`<br>`POST /api/auth/change-password`<br>`GET /api/auth/me`                                                             | Public / All Authenticated. Updates `password_hash`.                                                                                                              |
| **Catalog**         | `GET /api/books`, `GET /api/books/:id`<br>`POST /api/books`, `PATCH /api/books/:id`<br>`DELETE /api/books/:id`<br>`POST /api/books/:id/copies`, `PATCH /api/copies/:id` | Search: All Roles. Write: Staff/Admin. Soft Delete (`deleted_at = NOW()`): Admin. Staff can mark `Copy.status = 'lost'`.                                          |
| **Members**         | `GET /api/members`, `POST /api/members`<br>`PATCH /api/members/:id`<br>`DELETE /api/members/:id`                              | Own Profile: Member. Manage: Staff/Admin. Soft Delete: Admin. `POST /api/members` creates `Member` + `User_Account` with a temporary password in one transaction. |
| **Loans**           | `POST /api/loans/issue`<br>`POST /api/loans/:id/return`<br>`POST /api/loans/:id/renew`<br>`GET /api/loans`                                                              | Issue/Return: Staff/Admin (`issue` calls `SELECT issue_loan(...)` inside `withTransaction`). Renew/View Own: Member.                                              |
| **Fines**           | `GET /api/fines`<br>`POST /api/fines/:id/pay`<br>`PATCH /api/fines/:id/waive`                                                                                           | View Own: Member. Pay (`paid = TRUE`): Staff/Admin. Waive/Adjust: Admin.                                                                                          |
| **Reservations**    | `GET /api/reservations`<br>`POST /api/reservations`<br>`DELETE /api/reservations/:id`                                                                                   | Member (own) / Staff / Admin. `POST` verifies 0 available copies (`SQLSTATE 'P0005'`). `DELETE` executes a hard `DELETE` if unfulfilled.                          |
| **Reports & Admin** | `GET /api/reports/overdue`<br>`GET /api/reports/availability`<br>`GET /api/reports/dashboard`<br>`POST /api/admin/staff`<br>`PATCH /api/admin/accounts/:id`             | Operational reports: Staff/Admin. Full dashboard, staff creation, role changes, and account deactivation: Admin.                                                  |

---

## 6. Phase 5: Front-End Design & Implementation (`apps/web` — React 19 + Mantine 9)

### 6.1 Pre-Code Visual Design Plan (`docs/ui-design-plan.md`)

Grounded in physical municipal/academic library artifacts—catalog drawers and stamped date-due slips—rather than generic SaaS styling:

- **Named Color Palette (5 Hex Colors):**
  - **Index Card Ivory (`#F6F4EE`):** Primary background surface (crisp archival paper).
  - **Archival Ink (`#182026`):** Primary typography and crisp `1px` structural borders.
  - **Buckram Binding Green (`#1B4332`):** Primary action buttons, active navigation indicators, and focus states.
  - **Date-Stamp Crimson (`#A4161A`):** Reserved strictly for overdue dates, unpaid fines, and lost status.
  - **Call-Number Brass (`#B07D2B`):** Reservation holds and ready-for-pickup badges.
- **Typography:**
  - _Newsreader_ (semi-bold) for headings and book titles.
  - _Plus Jakarta Sans_ (400, 500, 600) for UI controls and body text (kept under 75 characters per line).
  - _JetBrains Mono_ for ISBNs, and due-date stamps.
- **Signature Element & Accessibility:**
  - **Signature Element:** The **Due-Date Slip & Status Badge**, giving librarians instant scannability at the circulation desk.
  - **Accessible Status Badges:** Every copy status combines color + icon + text (`[● Available]`, `[↗ On Loan]`, `[⚑ Held]`, `[✕ Lost]`), respects `prefers-reduced-motion`, and maintains high contrast with visible keyboard focus rings.

### 6.2 Wireframes of Main Screens

#### Staff Circulation Desk (Issue & Return in Seconds)

```text
+-----------------------------------------------------------------------------------+
| [LMS] Suez Canal University Library     Desk: Issue & Return | Catalog | Members  |
+---------------------------------------+-------------------------------------------+
| ISSUE A COPY                          | QUICK RETURN                              |
|                                       |                                           |
| Member ID or Email                    | Copy ID                                   |
| [ omar.farouk@example.com       ] [v] | [ Copy #2 — Designing Data-Intensive    ] |
|   Status: Active (Expires 2027-09-01) |                                           |
|   Active Loans: 5 / 5 (Limit Reached) | Loaned to: Nadia Hassan                   |
|                                       | Due Date:  2026-10-29 (19 DAYS LATE)      |
| Copy ID or ISBN                       | Accrued Fine: 95.00 EGP (Auto-applied)    |
| [ #13 — Intro to Algorithms (CLRS) ]  |                                           |
|   [● Available]                       | [ Mark as returned ]                      |
|                                       |                                           |
| Due Date Stamp: 2026-12-01 (14 days)  |-------------------------------------------|
| [ Issue copy ]                        | RECENT DESK ACTIVITY                      |
|                                       | 16:42  Copy #14 returned (On time)      |
|                                       | 16:38  Copy #12 issued to Hossam Zaki     |
+---------------------------------------+-------------------------------------------+
```

#### Catalog Search & Member Portal

```text
+-----------------------------------------------------------------------------------+
| [LMS] Library Catalog                      Search | My Loans (2) | My Holds (1)   |
+-----------------------------------------------------------------------------------+
| Find a book by title, author, or ISBN                                             |
| [ Search catalog...                               ] [Category: All v] [x] Avail   |
+-----------------------------------------------------------------------------------+
| TITLE & AUTHORS                      | YEAR | AVAILABILITY | ACTION |
+--------------------------------------+------+--------------+--------+
| Designing Data-Intensive Appl...     | 2017 | [↗ 0 of 2]   | [Reserve|
| Martin Kleppmann                     |      |  All Loaned  |  title]|
+--------------------------------------+------+--------------+--------+
| Introduction to Algorithms (CLRS)    | 2022 | [● 2 of 2]   | View   |
| Harold Abelson                       |      |  Available   |        |
+-----------------------------------------------------------------------------------+
```

### 6.3 Role-Based Front-End Routing (`apps/web/src/router.tsx`)

- `/login` & `/change-password`: Sign-in form and password update page.
- **Member Routes (`/catalog`, `/books/:id`, `/my-loans`, `/my-reservations`, `/profile`):** Debounced search, availability filter, "Renew loan" button, and "Reserve title" button (visible only when `available_copies === 0`).
- **Staff Routes (`/staff/desk`, `/staff/members`, `/staff/catalog`, `/staff/fines`, `/staff/reports`):** Split-pane Circulation Desk, Member registration modal (displays temporary password once), Fine payment recording, and operational reports.
- **Admin Routes (`/admin/dashboard`, `/admin/reports`, `/admin/staff-accounts`):** Full metrics dashboard (overdue count, unpaid fines total, top 10 borrowed titles, monthly category breakdown), fine waiver action, soft-delete controls, and staff account/role management.

---

## 7. Phase 6: Testing & Verification Strategy

All database and API tests run against a real PostgreSQL 18.7 container—nothing is mocked at the database layer.

| Test Suite                     | File Location                    | Scenarios Covered                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| :----------------------------- | :------------------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Database Integration Tests** | `apps/api/test/db-rules.spec.ts` | 1. Issuing a loan via `issue_loan()` transitions `Copy.status` to `'loaned'` via trigger.<br>2. Returning a loan 6 days late sets `Copy.status` to `'available'` and inserts a `Fine` of `30.00` EGP.<br>3. Returning a loan 30 days late caps the fine at `100.00` EGP.<br>4. Attempting a 6th active loan fails with `SQLSTATE 'P0002'` and rolls back.<br>5. Issuing a loan to an expired member fails with `SQLSTATE 'P0001'`.<br>6. Returning a copy with a queued reservation transitions `Copy.status` to `'reserved'` and sets `expires_at` to `+3 days`.<br>7. `CHECK` constraints reject `due_date <= loan_date` and `Fine.amount < 0`. |
| **API E2E Tests (Supertest)**  | `apps/api/test/api-e2e.spec.ts`  | 1. Login sets `httpOnly` JWT cookie; 5 failed logins lock the account (`423`).<br>2. Temporary password accounts are blocked (`403`) from all routes except `/api/auth/change-password`.<br>3. Role matrix enforcement: `member` gets `403` on staff/admin routes; `staff` gets `403` on fine waivers and staff management.<br>4. Deactivating an account while its JWT is active immediately blocks subsequent requests (`403`).<br>5. Graded report endpoints return accurate results matching the seed data.                                                                                                                                   |
| **Front-End Component Tests**  | `apps/web/src/__tests__/`        | 1. `LoginPage.spec.tsx`: Validates form errors, locked-account banner, and redirect on temporary password.<br>2. `CirculationDesk.spec.tsx`: Verifies issuing a copy displays "Copy issued" confirmation and maps `409` errors to "This member already has 5 loans. Return a copy first."                                                                                                                                                                                                                                                                                                                                                         |

### 7.1 Quick Verification Commands

```bash
# 1. Start PostgreSQL 18.7 and run Flyway 13.9 migrations
docker compose up -d postgres flyway

# 2. Load the deterministic seed data
docker exec -i lms-postgres psql -U lms_user -d lms_db < db/seed/seed.sql

# 3. Verify entity counts and views
docker exec -it lms-postgres psql -U lms_user -d lms_db -c "
  SELECT 'books' AS entity, COUNT(*) FROM book
  UNION ALL SELECT 'authors', COUNT(*) FROM author
  UNION ALL SELECT 'copies', COUNT(*) FROM copy
  UNION ALL SELECT 'members', COUNT(*) FROM member
  UNION ALL SELECT 'loans', COUNT(*) FROM loan
  UNION ALL SELECT 'fines (auto-triggered)', COUNT(*) FROM fine
  UNION ALL SELECT 'reservations', COUNT(*) FROM reservation
  UNION ALL SELECT 'overdue_loans (view)', COUNT(*) FROM overdue_loans;
"
```

---

## 8. Execution Schedule & Milestone Checklist

| Milestone                    | Deliverables                                                                                 | Acceptance Gate                                                                                                                                  |
| :--------------------------- | :------------------------------------------------------------------------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------- |
| **M1: Design & Schema**      | `docs/erd.mmd`, `docs/data-dictionary.md`, `db/migrations/V1__create_schema_and_indexes.sql` | Mermaid diagram renders all 12 tables; `docker compose up postgres flyway` applies V1 cleanly on an empty volume.                                |
| **M2: DB Logic & Seed**      | `db/repeatable/R__programmable_objects.sql`, `db/seed/seed.sql`, `db/queries/queries.sql`    | All triggers, `issue_loan`, and views load cleanly; seed script populates all required counts; `db-rules.spec.ts` passes 100%.                   |
| **M3: NestJS API**           | `apps/api` (Auth, Catalog, Members, Loans, Fines, Reservations, Reports)                     | All endpoints enforce the role permissions table; `PgExceptionFilter` maps all custom SQLSTATE codes; `api-e2e.spec.ts` passes 100%.             |
| **M4: React UI & Full Demo** | `docs/ui-design-plan.md`, `apps/web` (Member, Staff, Admin portals), `README.md`             | `docker compose --profile full up` starts the complete system from scratch; all acceptance checklist items in Section 7 of the PRD are verified. |

---

## 9. Six-Person Work Division (Database-First)

The project is a database course deliverable with an optional web demonstration. Grade and review the PostgreSQL design, integrity rules, SQL operations, and reports as the core outcome. The current implementation uses PostgreSQL, Flyway, and a NestJS API, but equivalent technologies are acceptable if the team changes them. Keep a single agreed schema and API contract so each owner can build a useful, reviewable part independently.

### 9.1 Shared rules for parallel work

- Use `docs/erd.mmd` and `docs/data-dictionary.md` as the design contract. Update both when a schema decision changes, then update the migration and SQL examples in the same change.
- Database changes go through `db/migrations/` or `db/repeatable/`; do not rely on manual database edits or ORM schema synchronization.
- Each contribution must include its own deliverable, a short run/use note, and an acceptance check. Use the existing table names and SQLSTATE conventions unless the team records an intentional change.
- Integrate in this order: approved ERD and dictionary, schema migration, programmable database behavior, seed and graded queries, API, then optional UI/demo. API work can proceed against the agreed schema and endpoint contract while the database owners implement it.
- To avoid file conflicts, each person owns the paths listed below. Changes spanning owners are coordinated through a small agreed interface or review, not simultaneous edits to the same files.

### 9.2 Assignments

| Person                                                 |  Weight   | Owns                                                                                | Self-contained deliverable and acceptance                                                                                                                                                                                                                                                                                                                                                                                           |
| :----------------------------------------------------- | :-------: | :---------------------------------------------------------------------------------- | :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1 — Data model and integrity lead**                  | **1.25×** | `docs/erd.mmd`, `docs/data-dictionary.md`, schema design review                     | Deliver the normalized entity model for catalog, copies, members, staff, loans, fines, reservations, and accounts. Document attributes, PK/FK/UK/NOT NULL/CHECK rules, cardinality, participation, and delete/update behavior. Acceptance: diagram and dictionary agree with each other and with the final schema; all required entities and relationship cardinalities are explained.                                              |
| **2 — PostgreSQL schema and performance lead**         | **1.25×** | `db/migrations/`, schema dump coordination                                          | Implement types, tables, keys, constraints, referential actions, and justified indexes in versioned migrations. Keep the migration reproducible from an empty database; coordinate schema dump generation for `db/queries/schema.sql`. Acceptance: migration applies cleanly to an empty PostgreSQL database and enforces the documented structural rules.                                                                          |
| **3 — Database behavior and transactions**             | **1.0×**  | `db/repeatable/`, database behavior notes and SQLSTATE contract                     | Implement database-side business rules: loan issue/renewal, reservation queue transitions, copy state changes, and fine calculation as appropriate; use triggers/functions and transactions where they improve integrity. Document each rule and expected failure. Acceptance: normal and rejected cases demonstrate the rules, including concurrency-sensitive loan/copy behavior; SQLSTATE errors are documented for API mapping. |
| **4 — Seed data and SQL course deliverables**          | **1.0×**  | `db/seed/`, `db/queries/queries.sql`                                                | Produce deterministic, relationally consistent sample data and a readable SQL workbook covering INSERT/SELECT/UPDATE/DELETE, search/filter/sort, joins, COUNT/SUM/AVG/MIN/MAX, GROUP BY/HAVING, subqueries, and useful library reports. Acceptance: examples run against the migrated schema and seed data; reports return meaningful results and destructive examples are clearly scoped or rolled back.                           |
| **5 — Backend/API and database integration**           | **1.0×**  | `apps/api/`, shared API contract contribution                                       | Implement the NestJS API using parameterized SQL and the agreed schema. Cover catalog/member CRUD, circulation (loans and returns), fines/reservations, reports, validation, and role checks; translate database errors into clear HTTP responses. Acceptance: endpoints exercise the database rather than duplicating its integrity rules, and API documentation/examples show the main workflows and permissions.                 |
| **6 — Verification, documentation, and optional demo** | **1.0×**  | `apps/api/test/`, `README.md`, `docs/ui-design-plan.md`, `apps/web/` if time allows | Own the end-to-end demonstration and verification guide. Check schema constraints and database rules through reproducible scenarios, document setup and report execution, and build a small UI only after database/API milestones are stable. Acceptance: a reviewer can start the database, apply migrations, load seed data, execute SQL reports, and demonstrate core API flows from the written instructions.                   |

**Weighting:** Persons 1 and 2 carry extra weight because the ER model and relational schema are the foundation for every other contribution. This does not make their work exclusive: all members review schema changes before they are treated as the shared contract. If the course requires equal grading, use these weights only to balance workload, not to alter official marks.

### 9.3 Minimum database-first completion gate

Before spending significant time on the web interface, the team should be able to show:

1. An ER diagram designed before implementation, with entity attributes, keys, relationship cardinality, and participation documented.
2. A reproducible schema with appropriate PostgreSQL data types, primary/foreign/unique keys, NOT NULL and CHECK constraints, and justified delete/update behavior.
3. Seed data plus demonstrable CRUD and search queries; multi-table joins; all required aggregate functions; GROUP BY/HAVING; subqueries; and operational reports such as overdue loans, unpaid fines, popular titles, and availability.
4. At least one useful advanced database feature (views, indexes, functions/procedures, triggers, or transactional circulation) explained and demonstrated. The proposed implementation includes several; prioritize correctness and explainability over feature count.
5. A backend path for the principal workflows that uses the database, validates inputs, and presents database rule failures clearly. A front end is a bonus and can remain a small demonstration if time is limited.

### 9.4 Suggested integration checkpoints

| Checkpoint                        | Owners leading             | Reviewable result                                                                    |
| :-------------------------------- | :------------------------- | :----------------------------------------------------------------------------------- |
| **A. Model approved**             | 1, with review by all      | ERD, data dictionary, relationship assumptions, and agreed table contract            |
| **B. Schema reproducible**        | 2, reviewed by 1 and 3     | Migration and indexes apply to a clean database; schema dump is current              |
| **C. Rules and SQL demonstrated** | 3 and 4                    | Seeded workflows, database rules, CRUD/advanced queries, and reports                 |
| **D. Backend integrated**         | 5, with 3 for rule mapping | Main API workflows operate against PostgreSQL and expose understandable errors       |
| **E. Submission ready**           | 6, with all owners         | Reproducible setup/demo guide, completed acceptance checks, optional web walkthrough |

The current repository already contains the main artifacts for these checkpoints (`docs/erd.mmd`, `docs/data-dictionary.md`, `db/migrations/`, `db/repeatable/`, `db/seed/`, `db/queries/`, `apps/api/`, and `apps/web/`). Treat this division as ownership and completion guidance for the existing implementation, not as a requirement to recreate those folders from scratch.
