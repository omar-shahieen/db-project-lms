-- ============================================================================
-- db/queries/queries.sql
-- Graded Course Deliverable: CRUD, Advanced Queries & 5 Operational Reports
-- ============================================================================

-- ============================================================================
-- CATALOG
-- ============================================================================

-- INSERT: Add a new book with its author and one physical copy
WITH
    new_book AS (
        INSERT INTO
            book (
                isbn,
                title,
                publication_year,
                category_id,
                publisher_id
            )
        VALUES (
                '978-0135957059',
                'The Pragmatic Programmer (20th Anniversary)',
                2019,
                2,
                2
            )
        RETURNING
            book_id
    ),
    new_author AS (
        INSERT INTO
            author (name)
        VALUES ('Andrew Hunt')
        RETURNING
            author_id
    ),
    link_author AS (
        INSERT INTO
            book_author (book_id, author_id)
        SELECT book_id, author_id
        FROM new_book
            CROSS JOIN new_author
    )
INSERT INTO
copy (book_id, status)
SELECT book_id, 'available'
FROM new_book
RETURNING
    copy_id,
    book_id,
    status;

-- UPDATE: Soft-delete a book
UPDATE book
SET
    deleted_at = NOW()
WHERE
    book_id = 12
    AND deleted_at IS NULL;

-- SELECT: Search by title, author or ISBN; only titles with a free copy; newest first
SELECT ab.book_id, ab.isbn, ab.title, ab.authors, ab.category_name, ab.publication_year, ab.available_copies, ab.total_copies
FROM available_books ab
WHERE (
        ab.title ILIKE '%algorithm%'
        OR ab.authors ILIKE '%algorithm%'
        OR ab.isbn ILIKE '%algorithm%'
    )
    AND ab.available_copies > 0
ORDER BY ab.publication_year DESC, ab.title ASC;

-- Books that have never had any copy loaned
SELECT b.book_id, b.isbn, b.title
FROM book b
WHERE
    b.deleted_at IS NULL
    AND NOT EXISTS (
        SELECT 1
        FROM
        copy cp
        JOIN loan l ON l.copy_id = cp.copy_id
        WHERE
            cp.book_id = b.book_id
    );

-- Top 10 Most Borrowed Books
SELECT b.book_id, b.isbn, b.title, COUNT(l.loan_id) AS borrow_count
FROM book b
    JOIN
copy cp ON cp.book_id = b.book_id
JOIN loan l ON l.copy_id = cp.copy_id
WHERE
    b.deleted_at IS NULL
GROUP BY
    b.book_id,
    b.isbn,
    b.title
ORDER BY borrow_count DESC, b.title ASC
LIMIT 10;

-- ============================================================================
-- MEMBERSHIP
-- ============================================================================

-- INSERT: Register a new member
WITH
    new_member AS (
        INSERT INTO
            member (
                name,
                phone,
                join_date,
                membership_expiry
            )
        VALUES (
                'Tariq Mansour',
                '+20-100-555-0199',
                CURRENT_DATE,
                CURRENT_DATE + INTERVAL '1 year'
            )
        RETURNING
            member_id,
            name,
            membership_expiry
    ),
    new_account AS (
        INSERT INTO
            user_account (
                email,
                password_hash,
                role,
                member_id
            )
        SELECT 'tariq.mansour@example.com', '$2b$10$wqBki/4eG.nRsY7ik7Q/CehquJTgvezrNJawA65Kd3Y0zIEBArxsi', 'member', member_id
        FROM new_member
        RETURNING
            member_id,
            email
    )
SELECT nm.member_id, nm.name, na.email, nm.membership_expiry
FROM new_member nm
    JOIN new_account na ON na.member_id = nm.member_id;

-- UPDATE: Update member contact info
UPDATE member
SET
    phone = '+20-100-555-0188'
WHERE
    member_id = (
        SELECT member_id
        FROM user_account
        WHERE
            email = 'dina.gamil@example.com'
    )
    AND deleted_at IS NULL;

-- Members who have never borrowed a book
SELECT m.member_id, m.name, ua.email, m.join_date
FROM member m
    LEFT JOIN user_account ua ON ua.member_id = m.member_id
WHERE
    m.deleted_at IS NULL
    AND NOT EXISTS (
        SELECT 1
        FROM loan l
        WHERE
            l.member_id = m.member_id
    );

-- ============================================================================
-- INVENTORY
-- ============================================================================

-- DELETE: Hard-delete the copy of the newly added book, which has no loan history
DELETE FROM copy
 WHERE book_id = (SELECT book_id FROM book WHERE isbn = '978-0135957059')
   AND NOT EXISTS (SELECT 1 FROM loan WHERE loan.copy_id = copy.copy_id);

-- Copies Currently Available per Title
SELECT
    book_id,
    isbn,
    title,
    authors,
    category_name,
    total_copies,
    available_copies
FROM available_books
ORDER BY title ASC;

-- ============================================================================
-- CIRCULATION
-- ============================================================================

-- INSERT: Issue a loan via PL/pgSQL function
SELECT issue_loan (10, 16, 1, CURRENT_DATE) AS issued_loan_id;

-- UPDATE: Mark an active loan returned (fires trg_after_loan_return)
UPDATE loan
SET
    return_date = CURRENT_DATE
WHERE
    loan_id = 23
    AND return_date IS NULL;

-- Multi-table JOIN: All loans with Member Name, Book Title, and Staff Name
SELECT
    l.loan_id,
    m.name AS member_name,
    b.title AS book_title,
    ua.name AS issued_by_staff,
    l.loan_date,
    l.due_date,
    l.return_date
FROM loan l
    JOIN member m ON m.member_id = l.member_id
    JOIN
copy cp ON cp.copy_id = l.copy_id
JOIN book b ON b.book_id = cp.book_id
JOIN user_account ua ON ua.user_id = l.issued_by
ORDER BY l.loan_date DESC, l.loan_id DESC;

-- COUNT: Total loans per member
SELECT m.member_id, m.name, COUNT(l.loan_id) AS total_loans
FROM member m
    LEFT JOIN loan l ON l.member_id = m.member_id
GROUP BY
    m.member_id,
    m.name
ORDER BY total_loans DESC;

-- AVG: Average loan duration in days for returned loans
SELECT ROUND(
        AVG(l.return_date - l.loan_date)::NUMERIC, 2
    ) AS avg_loan_duration_days
FROM loan l
WHERE
    l.return_date IS NOT NULL;

-- MIN / MAX: Earliest and latest due dates among active loans
SELECT
    MIN(due_date) AS earliest_active_due_date,
    MAX(due_date) AS latest_active_due_date
FROM loan
WHERE
    return_date IS NULL;

-- GROUP BY + HAVING: Categories with more than 5 loans in a calendar month
SELECT
    DATE_TRUNC('month', l.loan_date)::DATE AS loan_month,
    c.name AS category_name,
    COUNT(l.loan_id) AS loan_count
FROM loan l
    JOIN
copy cp ON cp.copy_id = l.copy_id
JOIN book b ON b.book_id = cp.book_id
JOIN category c ON c.category_id = b.category_id
GROUP BY
    DATE_TRUNC('month', l.loan_date),
    c.category_id,
    c.name
HAVING
    COUNT(l.loan_id) > 5
ORDER BY loan_month DESC, loan_count DESC;

-- Loans per Category per Month
SELECT
    TO_CHAR(
        DATE_TRUNC('month', l.loan_date),
        'YYYY-MM'
    ) AS month,
    c.name AS category_name,
    COUNT(l.loan_id) AS total_loans
FROM loan l
    JOIN
copy cp ON cp.copy_id = l.copy_id
JOIN book b ON b.book_id = cp.book_id
JOIN category c ON c.category_id = b.category_id
GROUP BY
    DATE_TRUNC('month', l.loan_date),
    c.name
ORDER BY month DESC, total_loans DESC;

-- ============================================================================
-- FINES
-- ============================================================================

-- SUM: Total paid and unpaid fines
SELECT
    COALESCE(
        SUM(amount) FILTER (
            WHERE
                paid = TRUE
        ),
        0.00
    ) AS total_paid_fines_egp,
    COALESCE(
        SUM(amount) FILTER (
            WHERE
                paid = FALSE
        ),
        0.00
    ) AS total_unpaid_fines_egp
FROM fine;

-- Overdue Loans ordered by days_late DESC
SELECT * FROM overdue_loans ORDER BY days_late DESC, loan_id ASC;

-- Unpaid Fines per Member
SELECT
    m.member_id,
    m.name AS member_name,
    ua.email,
    COUNT(f.fine_id) AS unpaid_fine_count,
    SUM(f.amount) AS total_unpaid_egp
FROM
    member m
    JOIN loan l ON l.member_id = m.member_id
    JOIN fine f ON f.loan_id = l.loan_id
    LEFT JOIN user_account ua ON ua.member_id = m.member_id
WHERE
    f.paid = FALSE
GROUP BY
    m.member_id,
    m.name,
    ua.email
ORDER BY total_unpaid_egp DESC;

-- ============================================================================
-- RESERVATIONS
-- ============================================================================

-- DELETE: Cancel a waiting reservation, then hard-delete it
UPDATE reservation
SET
    status = 'cancelled'
WHERE
    reservation_id = 4
    AND status = 'queued';

DELETE FROM reservation
WHERE
    reservation_id = 4
    AND status = 'cancelled';