-- Auto-generated combined schema (migrations + repeatable programmable objects)

-- ============================================================================
-- Catalog: the titles the library offers.
-- Tables: category, publisher, author, book, book_author
-- Soft delete: a row with deleted_at set is hidden but kept for history.
-- ============================================================================

-- category - subject area of a book
CREATE TABLE category (
    category_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE
);

-- publisher - company that published a book
CREATE TABLE publisher (
    publisher_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(150) NOT NULL
);

-- author - person who wrote one or more books (soft delete)
CREATE TABLE author (
    author_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    deleted_at TIMESTAMPTZ
);

-- book - a title, not a physical item (soft delete)
-- The columns from description to rating are optional details for the catalog.
CREATE TABLE book (
    book_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    isbn VARCHAR(20) NOT NULL UNIQUE,
    title VARCHAR(255) NOT NULL,
    publication_year INTEGER CHECK (
        publication_year BETWEEN 1450 AND 2100
    ),
    category_id INTEGER NOT NULL REFERENCES category (category_id) ON UPDATE CASCADE,
    publisher_id INTEGER NOT NULL REFERENCES publisher (publisher_id) ON UPDATE CASCADE,
    description TEXT, -- summary shown on the book page
    page_count INTEGER CHECK (page_count > 0), -- length of this edition
    language VARCHAR(50), -- for example 'English'
    edition VARCHAR(100), -- for example '1st Edition'
    rating NUMERIC(2, 1) CHECK (rating BETWEEN 0 AND 5), -- score out of 5, one decimal
    deleted_at TIMESTAMPTZ
);

-- book_author - links books and authors (many to many)
CREATE TABLE book_author (
    book_id INTEGER NOT NULL REFERENCES book (book_id) ON DELETE CASCADE ON UPDATE CASCADE,
    author_id INTEGER NOT NULL REFERENCES author (author_id) ON DELETE CASCADE ON UPDATE CASCADE,
    PRIMARY KEY (book_id, author_id)
);

-- Catalog: look up active books by title or ISBN
CREATE INDEX idx_book_title ON book (title) WHERE deleted_at IS NULL;

CREATE INDEX idx_book_isbn ON book (isbn) WHERE deleted_at IS NULL;


-- ============================================================================
-- Membership: library members and everyone who can sign in.
-- Tables: member, user_account
-- ============================================================================

-- Permission level of a login account
CREATE TYPE account_role AS ENUM (
    'member',     -- borrows and reserves
    'staff',      -- runs the circulation desk and catalog
    'admin'       -- staff rights plus accounts, waivers and reports
);

-- member - a library patron (soft delete)
-- The email address is on user_account.
CREATE TABLE member (
    member_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    phone VARCHAR(30),
    join_date DATE NOT NULL DEFAULT CURRENT_DATE,
    membership_expiry DATE NOT NULL,
    deleted_at TIMESTAMPTZ,
    CONSTRAINT chk_member_expiry CHECK (membership_expiry > join_date)
);

-- user_account - sign-in details and role for members, staff and admins
-- A member account points to a member row. A staff or admin account holds its
-- own name and job title. chk_account_entity_link enforces one or the other.
CREATE TABLE user_account (
    user_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role account_role NOT NULL,
    member_id INTEGER UNIQUE REFERENCES member (member_id) ON UPDATE CASCADE,
    name VARCHAR(150),
    job_title VARCHAR(50),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_account_entity_link CHECK (
        (
            role = 'member'
            AND member_id IS NOT NULL
            AND name IS NULL
            AND job_title IS NULL
        )
        OR (
            role IN ('staff', 'admin')
            AND member_id IS NULL
            AND name IS NOT NULL
            AND job_title IS NOT NULL
        )
    )
);


-- ============================================================================
-- Inventory: the physical copies on the shelves. Needs the catalog tables.
-- Table: copy
-- ============================================================================

-- State of one physical copy on or off the shelf
CREATE TYPE copy_status AS ENUM (
    'available',  -- on the shelf, can be issued
    'loaned',     -- out with a member
    'reserved',   -- held for the member next in the queue
    'lost'        -- missing, cannot circulate
);

-- copy - one physical item of a book (soft delete)
-- status is kept up to date by the loan and reservation triggers.
CREATE TABLE
copy (
    copy_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    book_id INTEGER NOT NULL REFERENCES book (book_id) ON UPDATE CASCADE,
    status copy_status NOT NULL DEFAULT 'available',
    deleted_at TIMESTAMPTZ
);

-- Inventory: find copies by status, for example all available copies
CREATE INDEX idx_copy_status ON
copy (status)
WHERE
    deleted_at IS NULL;


-- ============================================================================
-- Circulation: lending and returning. Needs the membership and inventory tables.
-- Table: loan
-- ============================================================================

-- loan - one borrowing of one copy (history, never deleted)
-- return_date is NULL while the copy is still out.
CREATE TABLE loan (
    loan_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    copy_id INTEGER NOT NULL REFERENCES
    copy (copy_id) ON UPDATE CASCADE,
    member_id INTEGER NOT NULL REFERENCES member (member_id) ON UPDATE CASCADE,
    issued_by INTEGER NOT NULL REFERENCES user_account (user_id) ON UPDATE CASCADE,
    loan_date DATE NOT NULL DEFAULT CURRENT_DATE,
    due_date DATE NOT NULL,
    return_date DATE,
    renewal_count INTEGER NOT NULL DEFAULT 0 CHECK (renewal_count BETWEEN 0 AND 1),
    CONSTRAINT chk_loan_dates CHECK (due_date > loan_date),
    CONSTRAINT chk_return_date CHECK (
        return_date IS NULL
        OR return_date >= loan_date
    )
);

-- A copy can have only one unreturned loan at a time
CREATE UNIQUE INDEX idx_unique_active_copy_loan ON loan (copy_id)
WHERE
    return_date IS NULL;

-- Circulation: a member's loan history, and open loans by due date (overdue report)
CREATE INDEX idx_loan_member_id ON loan (member_id);

CREATE INDEX idx_loan_due_date ON loan (due_date)
WHERE
    return_date IS NULL;


-- ============================================================================
-- Fines: late fees. Needs the circulation table.
-- Table: fine
-- ============================================================================

-- fine - late fee, at most one per loan (history, never deleted)
-- Created by the trigger that runs when a loan is returned late.
CREATE TABLE fine (
    fine_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    loan_id INTEGER NOT NULL UNIQUE REFERENCES loan (loan_id) ON UPDATE CASCADE,
    amount NUMERIC(8, 2) NOT NULL CHECK (
        amount >= 0.00
        AND amount <= 100.00
    ),
    paid BOOLEAN NOT NULL DEFAULT FALSE
);


-- ============================================================================
-- Reservations: the hold queue for a title. Needs the catalog and membership tables.
-- Table: reservation
-- ============================================================================

-- Life cycle of a hold on a title
CREATE TYPE reservation_status AS ENUM (
    'queued',     -- waiting for a copy to be returned
    'ready',      -- a copy is held, waiting for pickup
    'fulfilled',  -- the member borrowed the copy
    'expired',    -- not picked up in time
    'cancelled'   -- withdrawn
);

-- reservation - a member's place in the queue for a title
-- ready_at and expires_at are set when a copy becomes held for pickup.
CREATE TABLE reservation (
    reservation_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    book_id INTEGER NOT NULL REFERENCES book (book_id) ON UPDATE CASCADE,
    member_id INTEGER NOT NULL REFERENCES member (member_id) ON UPDATE CASCADE,
    reservation_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ready_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    status reservation_status NOT NULL DEFAULT 'queued'
);

-- Hold queue: open holds of a title in the order they were placed
CREATE INDEX idx_reservation_queue ON reservation (book_id, reservation_date)
WHERE
    status IN ('queued', 'ready');


-- ============================================================================
-- Catalog rules and views.
-- Error codes: P0007 cannot archive a title while copies are on loan
-- ============================================================================

-- A title cannot be archived while any of its copies is on loan: the desk would
-- no longer list them, so they could not be returned
CREATE OR REPLACE FUNCTION fn_trg_before_book_archive()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_on_loan INTEGER;
BEGIN
    -- Wait for any loan being issued on these copies
    PERFORM 1 FROM copy WHERE book_id = OLD.book_id FOR UPDATE;

    SELECT COUNT(*) INTO v_on_loan
      FROM loan l
      JOIN copy cp ON cp.copy_id = l.copy_id
     WHERE cp.book_id = OLD.book_id
       AND l.return_date IS NULL;

    IF v_on_loan > 0 THEN
        RAISE EXCEPTION 'Book % has % copies on loan', OLD.book_id, v_on_loan
            USING ERRCODE = 'P0007',
                  DETAIL = format('This title cannot be archived: %s of its copies are on loan.', v_on_loan);
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_before_book_archive ON book;
CREATE TRIGGER trg_before_book_archive
BEFORE UPDATE OF deleted_at ON book
FOR EACH ROW
WHEN (OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL)
EXECUTE FUNCTION fn_trg_before_book_archive();

-- Every active title with its authors and copy counts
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


-- ============================================================================
-- Circulation: issue, renew and return.
-- Error codes: P0001 membership inactive or expired, P0002 loan limit reached,
--              P0003 copy unavailable, P0004 loan cannot be renewed
-- ============================================================================

-- Lend a copy. Checks the staff account, membership, loan limit and copy status.
CREATE OR REPLACE FUNCTION issue_loan(
    p_member_id INTEGER,
    p_copy_id INTEGER,
    p_issued_by INTEGER,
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
    v_new_loan_id INTEGER;
    v_policy RECORD;
BEGIN
    SELECT * INTO v_policy FROM library_policy();
    PERFORM expire_holds();

    -- Only an active staff or admin account may issue a loan
    IF NOT EXISTS (
        SELECT 1 FROM user_account
         WHERE user_id = p_issued_by
           AND role IN ('staff', 'admin')
           AND is_active
    ) THEN
        RAISE EXCEPTION 'Account % is not an active staff account', p_issued_by
            USING ERRCODE = '23514';
    END IF;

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

    -- Check the active loan limit
    SELECT COUNT(*)
      INTO v_active_loans
      FROM loan
     WHERE member_id = p_member_id
       AND return_date IS NULL;

    IF v_active_loans >= v_policy.max_active_loans THEN
        RAISE EXCEPTION 'Member % already has % active loans', p_member_id, v_active_loans
            USING ERRCODE = 'P0002',
                  DETAIL = format('This member already has %s active loans. Return a copy first.', v_active_loans);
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

    -- Checked after the copy lock, so a title archived meanwhile is seen
    IF EXISTS (SELECT 1 FROM book WHERE book_id = v_copy_book_id AND deleted_at IS NOT NULL) THEN
        RAISE EXCEPTION 'Book of copy % is archived', p_copy_id
            USING ERRCODE = 'P0003';
    END IF;

    IF v_copy_status = 'reserved' THEN
        -- Allow only if this member has a ready hold on the title
        SELECT reservation_id
          INTO v_ready_res_id
          FROM reservation
         WHERE book_id = v_copy_book_id
           AND member_id = p_member_id
           AND status = 'ready'
           AND (expires_at IS NULL OR expires_at >= NOW())
           FOR UPDATE;

        IF v_ready_res_id IS NULL THEN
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

    -- Insert Loan; AFTER INSERT trigger sets copy status to 'loaned'
    INSERT INTO loan (copy_id, member_id, issued_by, loan_date, due_date)
    VALUES (p_copy_id, p_member_id, p_issued_by, p_loan_date, p_loan_date + v_policy.loan_period_days)
    RETURNING loan_id INTO v_new_loan_id;

    RETURN v_new_loan_id;
END;
$$;

-- Extend a loan. Refused if overdue, already renewed, or the title has a hold.
CREATE OR REPLACE FUNCTION renew_loan(p_loan_id INTEGER)
RETURNS loan
LANGUAGE plpgsql
AS $$
DECLARE
    v_loan loan%ROWTYPE;
    v_book_id INTEGER;
    v_has_reservation BOOLEAN;
    v_policy RECORD;
BEGIN
    SELECT * INTO v_policy FROM library_policy();
    SELECT * INTO v_loan FROM loan WHERE loan_id = p_loan_id FOR UPDATE;

    IF NOT FOUND OR v_loan.return_date IS NOT NULL OR v_loan.renewal_count >= v_policy.max_renewals OR CURRENT_DATE > v_loan.due_date THEN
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
       SET due_date = due_date + v_policy.renewal_period_days,
           renewal_count = renewal_count + 1
     WHERE loan_id = p_loan_id
    RETURNING * INTO v_loan;

    RETURN v_loan;
END;
$$;

-- Loan created: mark the copy 'loaned'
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

-- Loan returned: hold the copy for the next in line or free it; fine if late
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
               expires_at = NOW() + make_interval(days => (SELECT hold_pickup_days FROM library_policy()))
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


-- ============================================================================
-- Fines: late fee calculation and the overdue view.
-- overdue_loans calls calculate_fine(), so the function must stay above it.
-- ============================================================================

-- Late fee of a loan, as of its return date or today: daily rate and cap come from library_policy()
CREATE OR REPLACE FUNCTION calculate_fine(p_loan_id INTEGER)
RETURNS NUMERIC(8, 2)
LANGUAGE plpgsql
AS $$
DECLARE
    v_due_date DATE;
    v_effective_return DATE;
    v_days_late INTEGER;
    v_policy RECORD;
BEGIN
    SELECT * INTO v_policy FROM library_policy();

    SELECT due_date, COALESCE(return_date, CURRENT_DATE)
      INTO v_due_date, v_effective_return
      FROM loan
     WHERE loan_id = p_loan_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Loan % not found', p_loan_id;
    END IF;

    v_days_late := GREATEST(0, v_effective_return - v_due_date);
    RETURN LEAST(v_days_late * v_policy.fine_per_day_egp, v_policy.fine_cap_egp);
END;
$$;

-- Unreturned loans past their due date, with the fee so far
CREATE OR REPLACE VIEW overdue_loans AS
SELECT
    l.loan_id,
    l.copy_id,
    b.book_id,
    b.title AS book_title,
    b.isbn,
    m.member_id,
    m.name AS member_name,
    ua.email AS member_email,
    l.loan_date,
    l.due_date,
    (CURRENT_DATE - l.due_date) AS days_late,
    calculate_fine(l.loan_id) AS projected_fine_egp
FROM loan l
JOIN copy cp ON cp.copy_id = l.copy_id
JOIN book b ON b.book_id = cp.book_id
JOIN member m ON m.member_id = l.member_id
LEFT JOIN user_account ua ON ua.member_id = m.member_id
WHERE l.return_date IS NULL
  AND l.due_date < CURRENT_DATE;


-- ============================================================================
-- Library settings: the single source for policy numbers and public details.
-- ============================================================================

-- Circulation policy: the single source for every loan, fine and hold limit
-- Dropped first: CREATE OR REPLACE cannot change a function's result columns
DROP FUNCTION IF EXISTS library_policy();
CREATE FUNCTION library_policy()
RETURNS TABLE (
    loan_period_days INTEGER,
    renewal_period_days INTEGER,
    max_active_loans INTEGER,
    max_renewals INTEGER,
    fine_per_day_egp NUMERIC,
    fine_cap_egp NUMERIC,
    hold_pickup_days INTEGER,
    membership_term_months INTEGER
)
LANGUAGE sql
STABLE
AS $$
    SELECT 14, 14, 5, 1, 5.00, 100.00, 3, 12;
$$;

-- Public details of the library, shown before sign-in
CREATE OR REPLACE FUNCTION library_info()
RETURNS TABLE (name TEXT)
LANGUAGE sql
STABLE
AS $$
    SELECT 'Suez Canal University Library'::TEXT;
$$;


-- ============================================================================
-- Membership rules and views.
-- Error codes: P0007 cannot delete a member with books on loan
-- ============================================================================

-- A member cannot be deleted while they still have books
CREATE OR REPLACE FUNCTION fn_trg_before_member_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_on_loan INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_on_loan
      FROM loan
     WHERE member_id = OLD.member_id
       AND return_date IS NULL;

    IF v_on_loan > 0 THEN
        RAISE EXCEPTION 'Member % has % active loans', OLD.member_id, v_on_loan
            USING ERRCODE = 'P0007',
                  DETAIL = format('This member cannot be deleted: %s books are still on loan.', v_on_loan);
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_before_member_delete ON member;
CREATE TRIGGER trg_before_member_delete
BEFORE UPDATE OF deleted_at ON member
FOR EACH ROW
WHEN (OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL)
EXECUTE FUNCTION fn_trg_before_member_delete();

-- Every loan with book, issuer and fine details
CREATE OR REPLACE VIEW member_loan_history AS
SELECT
    l.loan_id,
    l.member_id,
    m.name AS member_name,
    b.book_id,
    b.title AS book_title,
    b.isbn,
    cp.copy_id,
    ua.name AS issued_by_staff,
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
JOIN user_account ua ON ua.user_id = l.issued_by
LEFT JOIN fine f ON f.loan_id = l.loan_id;


-- ============================================================================
-- Reservations: the hold queue and held copies.
-- Error codes: P0001 membership, P0003 book not found,
--              P0005 a copy is free, P0006 member already holds the title
-- ============================================================================

-- Close ready holds whose pickup time has passed
CREATE OR REPLACE FUNCTION expire_holds()
RETURNS VOID
LANGUAGE sql
AS $$
    UPDATE reservation
       SET status = 'expired'
     WHERE status = 'ready'
       AND expires_at < NOW();
$$;

-- Join the hold queue. Only when no copy is free, and once per member and title.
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
    PERFORM expire_holds();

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

    -- One open hold per member and title. The member row locked above stops two
    -- simultaneous requests from both passing this check.
    IF EXISTS (
        SELECT 1 FROM reservation
         WHERE book_id = p_book_id
           AND member_id = p_member_id
           AND status IN ('queued', 'ready')
    ) THEN
        RAISE EXCEPTION 'Member % already has an open hold on book %', p_member_id, p_book_id
            USING ERRCODE = 'P0006';
    END IF;

    INSERT INTO reservation (book_id, member_id, status)
    VALUES (p_book_id, p_member_id, 'queued')
    RETURNING reservation_id INTO v_new_res_id;

    RETURN v_new_res_id;
END;
$$;

-- When a title has more held copies than ready holds, pass one on or free it
CREATE OR REPLACE FUNCTION fn_trg_release_held_copy()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_copy_id INTEGER;
    v_next_res_id INTEGER;
BEGIN
    SELECT copy_id INTO v_copy_id
      FROM copy
     WHERE book_id = OLD.book_id
       AND status = 'reserved'
     ORDER BY copy_id
     LIMIT 1
       FOR UPDATE;

    IF v_copy_id IS NULL OR
       (SELECT COUNT(*) FROM copy WHERE book_id = OLD.book_id AND status = 'reserved')
       <= (SELECT COUNT(*) FROM reservation WHERE book_id = OLD.book_id AND status = 'ready') THEN
        RETURN NULL;
    END IF;

    SELECT reservation_id INTO v_next_res_id
      FROM reservation
     WHERE book_id = OLD.book_id
       AND status = 'queued'
     ORDER BY reservation_date ASC
     LIMIT 1
       FOR UPDATE;

    IF v_next_res_id IS NOT NULL THEN
        UPDATE reservation
           SET status = 'ready',
               ready_at = NOW(),
               expires_at = NOW() + make_interval(days => (SELECT hold_pickup_days FROM library_policy()))
         WHERE reservation_id = v_next_res_id;
    ELSE
        UPDATE copy
           SET status = 'available'
         WHERE copy_id = v_copy_id;
    END IF;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_after_ready_hold_delete ON reservation;
CREATE TRIGGER trg_after_ready_hold_delete
AFTER DELETE ON reservation
FOR EACH ROW
WHEN (OLD.status = 'ready')
EXECUTE FUNCTION fn_trg_release_held_copy();

-- 'fulfilled' is excluded: issue_loan() hands that copy to the borrower
DROP TRIGGER IF EXISTS trg_after_ready_hold_end ON reservation;
CREATE TRIGGER trg_after_ready_hold_end
AFTER UPDATE OF status ON reservation
FOR EACH ROW
WHEN (OLD.status = 'ready' AND NEW.status IN ('expired', 'cancelled'))
EXECUTE FUNCTION fn_trg_release_held_copy();
