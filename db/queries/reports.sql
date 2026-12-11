-- ============================================================================
-- db/queries/reports.sql
-- Read-only (SELECT only), safe to run any number of times on the seeded data.
-- These reports are NOT exposed by the API. The API already serves the overdue
-- list, the dashboard totals, the top 10 books, loans per category per month and
-- unpaid fines per member, so those are not repeated here.
--
-- Run:  docker exec -i lms-postgres psql -U lms_user -d lms_db < db/queries/reports.sql
-- ============================================================================

-- ============================================================================
-- CATALOG
-- ============================================================================

-- R1. Books that have never had any copy loaned (NOT EXISTS subquery)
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
    )
ORDER BY b.title;

-- R2. Copies per category: how many are on the shelf, out, held or lost
SELECT
    c.name AS category_name,
    COUNT(cp.copy_id) AS total_copies,
    COUNT(cp.copy_id) FILTER (
        WHERE
            cp.status = 'available'
    ) AS available,
    COUNT(cp.copy_id) FILTER (
        WHERE
            cp.status = 'loaned'
    ) AS loaned,
    COUNT(cp.copy_id) FILTER (
        WHERE
            cp.status = 'reserved'
    ) AS reserved,
    COUNT(cp.copy_id) FILTER (
        WHERE
            cp.status = 'lost'
    ) AS lost,
    ROUND(
        100.0 * COUNT(cp.copy_id) FILTER (
            WHERE
                cp.status = 'loaned'
        ) / NULLIF(COUNT(cp.copy_id), 0),
        1
    ) AS pct_on_loan
FROM category c
    LEFT JOIN book b ON b.category_id = c.category_id
    AND b.deleted_at IS NULL
    LEFT JOIN
copy cp ON cp.book_id = b.book_id
AND cp.deleted_at IS NULL
GROUP BY
    c.category_id,
    c.name
ORDER BY pct_on_loan DESC NULLS LAST, c.name;

-- R3. Lost copies with their titles
SELECT cp.copy_id, b.book_id, b.isbn, b.title
FROM
copy cp
JOIN book b ON b.book_id = cp.book_id
WHERE
    cp.status = 'lost'
    AND cp.deleted_at IS NULL
ORDER BY b.title, cp.copy_id;

-- R4. Titles in demand: no free copy and people waiting (JOIN + GROUP BY + HAVING)
SELECT
    b.book_id,
    b.title,
    COUNT(DISTINCT cp.copy_id) FILTER (
        WHERE
            cp.deleted_at IS NULL
    ) AS total_copies,
    COUNT(DISTINCT r.reservation_id) AS people_waiting
FROM book b
    JOIN reservation r ON r.book_id = b.book_id
    AND r.status IN ('queued', 'ready')
    LEFT JOIN
copy cp ON cp.book_id = b.book_id
WHERE
    b.deleted_at IS NULL
GROUP BY
    b.book_id,
    b.title
HAVING
    COUNT(DISTINCT r.reservation_id) > 0
ORDER BY people_waiting DESC, b.title;

-- ============================================================================
-- MEMBERSHIP
-- ============================================================================

-- R5. Members who have never borrowed a book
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
    )
ORDER BY m.join_date;

-- R6. Memberships that expire in the next 30 days, or already expired
SELECT
    m.member_id,
    m.name,
    ua.email,
    m.membership_expiry,
    (
        m.membership_expiry - CURRENT_DATE
    ) AS days_left,
    CASE
        WHEN m.membership_expiry < CURRENT_DATE THEN 'expired'
        ELSE 'expiring soon'
    END AS state
FROM member m
    LEFT JOIN user_account ua ON ua.member_id = m.member_id
WHERE
    m.deleted_at IS NULL
    AND m.membership_expiry <= CURRENT_DATE + 30
ORDER BY m.membership_expiry;

-- R7. Members who borrowed more than the average member (scalar subquery)
WITH
    loans_per_member AS (
        SELECT m.member_id, m.name, COUNT(l.loan_id) AS total_loans
        FROM member m
            LEFT JOIN loan l ON l.member_id = m.member_id
        WHERE
            m.deleted_at IS NULL
        GROUP BY
            m.member_id,
            m.name
    )
SELECT member_id, name, total_loans
FROM loans_per_member
WHERE
    total_loans > (
        SELECT AVG(total_loans)
        FROM loans_per_member
    )
ORDER BY total_loans DESC, name;

-- R8. Total loans per member (COUNT)
SELECT m.member_id, m.name, COUNT(l.loan_id) AS total_loans
FROM member m
    LEFT JOIN loan l ON l.member_id = m.member_id
GROUP BY
    m.member_id,
    m.name
ORDER BY total_loans DESC, m.name;

-- ============================================================================
-- CIRCULATION
-- ============================================================================

-- R9. Every loan with member, book title and staff name (multi-table JOIN)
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

-- R10. Average loan duration in days, for returned loans (AVG)
SELECT ROUND(
        AVG(l.return_date - l.loan_date)::NUMERIC, 2
    ) AS avg_loan_duration_days
FROM loan l
WHERE
    l.return_date IS NOT NULL;

-- R11. Earliest and latest due date among loans still out (MIN / MAX)
SELECT
    MIN(due_date) AS earliest_active_due_date,
    MAX(due_date) AS latest_active_due_date,
    COUNT(*) AS active_loans
FROM loan
WHERE
    return_date IS NULL;

-- R12. Category with more than 5 loans in a calendar month (GROUP BY + HAVING)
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

-- R13. Staff workload: loans issued per staff account, and how many are late
SELECT
    ua.user_id,
    ua.name AS staff_name,
    ua.job_title,
    COUNT(l.loan_id) AS loans_issued,
    COUNT(l.loan_id) FILTER (
        WHERE
            COALESCE(l.return_date, CURRENT_DATE) > l.due_date
    ) AS late_loans
FROM user_account ua
    LEFT JOIN loan l ON l.issued_by = ua.user_id
WHERE
    ua.role IN ('staff', 'admin')
GROUP BY
    ua.user_id,
    ua.name,
    ua.job_title
ORDER BY loans_issued DESC, ua.name;

-- R14. Renewal use: how many loans were renewed, per category
SELECT
    c.name AS category_name,
    COUNT(l.loan_id) AS total_loans,
    COUNT(l.loan_id) FILTER (
        WHERE
            l.renewal_count > 0
    ) AS renewed_loans,
    ROUND(
        100.0 * COUNT(l.loan_id) FILTER (
            WHERE
                l.renewal_count > 0
        ) / NULLIF(COUNT(l.loan_id), 0),
        1
    ) AS pct_renewed
FROM loan l
    JOIN
copy cp ON cp.copy_id = l.copy_id
JOIN book b ON b.book_id = cp.book_id
JOIN category c ON c.category_id = b.category_id
GROUP BY
    c.category_id,
    c.name
ORDER BY pct_renewed DESC, c.name;

-- ============================================================================
-- FINES
-- ============================================================================

-- R15. Total paid and unpaid fines, with counts (SUM + FILTER)
SELECT
    COUNT(*) FILTER (
        WHERE
            paid
    ) AS paid_fines,
    COUNT(*) FILTER (
        WHERE
            NOT paid
    ) AS unpaid_fines,
    COALESCE(
        SUM(amount) FILTER (
            WHERE
                paid
        ),
        0.00
    ) AS total_paid_egp,
    COALESCE(
        SUM(amount) FILTER (
            WHERE
                NOT paid
        ),
        0.00
    ) AS total_unpaid_egp,
    COALESCE(MAX(amount), 0.00) AS largest_fine_egp,
    ROUND(AVG(amount), 2) AS average_fine_egp
FROM fine;

-- R16. Fines per month of return, with collection rate
SELECT
    TO_CHAR(
        DATE_TRUNC('month', l.return_date),
        'YYYY-MM'
    ) AS month,
    COUNT(f.fine_id) AS fines_issued,
    SUM(f.amount) AS billed_egp,
    COALESCE(
        SUM(f.amount) FILTER (
            WHERE
                f.paid
        ),
        0.00
    ) AS collected_egp,
    ROUND(
        100.0 * COALESCE(
            SUM(f.amount) FILTER (
                WHERE
                    f.paid
            ),
            0
        ) / NULLIF(SUM(f.amount), 0),
        1
    ) AS pct_collected
FROM fine f
    JOIN loan l ON l.loan_id = f.loan_id
GROUP BY
    DATE_TRUNC('month', l.return_date)
ORDER BY month DESC;

-- R17. Members with an unpaid fine who also hold an overdue loan right now (subqueries)
SELECT m.member_id, m.name, ua.email
FROM member m
    LEFT JOIN user_account ua ON ua.member_id = m.member_id
WHERE
    m.member_id IN (
        SELECT l.member_id
        FROM loan l
            JOIN fine f ON f.loan_id = l.loan_id
        WHERE
            f.paid = FALSE
    )
    AND m.member_id IN (
        SELECT member_id
        FROM overdue_loans
    )
ORDER BY m.name;

-- ============================================================================
-- RESERVATIONS
-- ============================================================================

-- R18. Reservation outcomes: how holds end, with the share of each status
SELECT
    status,
    COUNT(*) AS reservations,
    ROUND(
        100.0 * COUNT(*) / SUM(COUNT(*)) OVER (),
        1
    ) AS pct_of_all
FROM reservation
GROUP BY
    status
ORDER BY reservations DESC;

-- R19. Hold queue per title, in the order members will be served
SELECT
    b.title,
    ROW_NUMBER() OVER (
        PARTITION BY
            r.book_id
        ORDER BY r.reservation_date
    ) AS queue_position,
    m.name AS member_name,
    r.status,
    r.reservation_date,
    r.expires_at
FROM
    reservation r
    JOIN book b ON b.book_id = r.book_id
    JOIN member m ON m.member_id = r.member_id
WHERE
    r.status IN ('queued', 'ready')
ORDER BY b.title, queue_position;