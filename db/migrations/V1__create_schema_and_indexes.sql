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
    shelf_location VARCHAR(50) NOT NULL,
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
    must_change_password BOOLEAN NOT NULL DEFAULT TRUE,
    failed_attempts INTEGER NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0),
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
