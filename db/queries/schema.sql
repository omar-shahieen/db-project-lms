-- Auto-generated combined schema (migrations + repeatable programmable objects)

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

-- 2. Issue Loan Function (Atomic check of expiry, 5-loan limit, and copy status)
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

-- 4. Place Reservation Function (Requires 0 available copies; raises P0005 otherwise)
CREATE OR REPLACE FUNCTION place_reservation(
    p_book_id INTEGER,
    p_member_id INTEGER
)
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_expiry DATE;
    v_member_deleted TIMESTAMPTZ;
    v_book_exists BOOLEAN;
    v_has_available BOOLEAN;
    v_new_res_id INTEGER;
BEGIN
    SELECT membership_expiry, deleted_at
      INTO v_expiry, v_member_deleted
      FROM member
     WHERE member_id = p_member_id
       FOR UPDATE;

    IF NOT FOUND OR v_member_deleted IS NOT NULL OR v_expiry < CURRENT_DATE THEN
        RAISE EXCEPTION 'Member % is inactive or expired', p_member_id
            USING ERRCODE = 'P0001';
    END IF;

    SELECT EXISTS (
        SELECT 1 FROM book WHERE book_id = p_book_id AND deleted_at IS NULL
    ) INTO v_book_exists;

    IF NOT v_book_exists THEN
        RAISE EXCEPTION 'Book % does not exist', p_book_id
            USING ERRCODE = 'P0003';
    END IF;

    SELECT EXISTS (
        SELECT 1 FROM copy
         WHERE book_id = p_book_id
           AND deleted_at IS NULL
           AND status = 'available'
    ) INTO v_has_available;

    IF v_has_available THEN
        RAISE EXCEPTION 'A copy of book % is currently available on shelf', p_book_id
            USING ERRCODE = 'P0005';
    END IF;

    INSERT INTO reservation (book_id, member_id, status)
    VALUES (p_book_id, p_member_id, 'queued')
    RETURNING reservation_id INTO v_new_res_id;

    RETURN v_new_res_id;
END;
$$;

-- 5. Trigger: After Loan Insert -> Set Copy Status to 'loaned'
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

-- 6. Trigger: After Loan Return -> Free or Reserve Copy & Create Fine if Late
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

-- 7. Views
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
    cp.shelf_location,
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
    cp.shelf_location,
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
