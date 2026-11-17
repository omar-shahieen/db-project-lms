-- ============================================================================
-- db/queries/queries.sql
-- Graded Course Deliverable: CRUD, Advanced Queries & 5 Operational Reports
-- ============================================================================

-- ============================================================================
-- SECTION 1: CRUD OPERATIONS
-- ============================================================================

-- 1.1 INSERT: Register a new member
INSERT INTO member (name, email, phone, join_date, membership_expiry)
VALUES ('Tariq Mansour', 'tariq.mansour@example.com', '+20-100-555-0199', CURRENT_DATE, CURRENT_DATE + INTERVAL '1 year')
RETURNING member_id, name, email, membership_expiry;

-- 1.2 INSERT: Add a new book, link to author, and add a physical copy
WITH new_book AS (
    INSERT INTO book (isbn, title, publication_year, category_id, publisher_id)
    VALUES ('978-0135957059', 'The Pragmatic Programmer (20th Anniversary)', 2019, 2, 2)
    RETURNING book_id
),
link_author AS (
    INSERT INTO book_author (book_id, author_id)
    SELECT book_id, 2 FROM new_book
)
INSERT INTO copy (book_id, shelf_location, status)
SELECT book_id, 'SE-220-A1', 'available' FROM new_book
RETURNING copy_id, book_id, shelf_location, status;

-- 1.3 INSERT: Issue a loan via PL/pgSQL function
SELECT issue_loan(10, 18, 1, CURRENT_DATE) AS issued_loan_id;

-- 1.4 UPDATE: Update member contact info
UPDATE member
   SET phone = '+20-100-555-0188'
 WHERE email = 'dina.gamil@example.com'
   AND deleted_at IS NULL;

-- 1.5 UPDATE: Mark an active loan returned (fires trg_after_loan_return)
UPDATE loan
   SET return_date = CURRENT_DATE
 WHERE loan_id = 23
   AND return_date IS NULL;

-- 1.6 UPDATE: Soft-delete a book
UPDATE book
   SET deleted_at = NOW()
 WHERE book_id = 12
   AND deleted_at IS NULL;

-- 1.7 DELETE: Hard-delete a cancelled reservation
DELETE FROM reservation
 WHERE reservation_id = 4
   AND status IN ('queued', 'cancelled');

-- 1.8 DELETE: Hard-delete a physical copy that has zero loan history
DELETE FROM copy
 WHERE copy_id = 18
   AND NOT EXISTS (SELECT 1 FROM loan WHERE loan.copy_id = copy.copy_id);

-- 1.9 SELECT: Search books by title/author/ISBN, filtered by availability, ordered by year
SELECT
    ab.book_id,
    ab.isbn,
    ab.title,
    ab.authors,
    ab.category_name,
    ab.publication_year,
    ab.available_copies,
    ab.total_copies
FROM available_books ab
WHERE (
    ab.title ILIKE '%data%'
    OR ab.authors ILIKE '%data%'
    OR ab.isbn ILIKE '%data%'
)
  AND ab.available_copies >= 0
ORDER BY ab.publication_year DESC, ab.title ASC;

-- ============================================================================
-- SECTION 2: REQUIRED ADVANCED QUERIES
-- ============================================================================

-- 2.1 Multi-table JOIN: All loans with Member Name, Book Title, Shelf Location, and Staff Name
SELECT
    l.loan_id,
    m.name AS member_name,
    b.title AS book_title,
    cp.shelf_location,
    s.name AS issued_by_staff,
    l.loan_date,
    l.due_date,
    l.return_date
FROM loan l
JOIN member m ON m.member_id = l.member_id
JOIN copy cp ON cp.copy_id = l.copy_id
JOIN book b ON b.book_id = cp.book_id
JOIN staff s ON s.staff_id = l.staff_id
ORDER BY l.loan_date DESC, l.loan_id DESC;

-- 2.2 Five Aggregates: COUNT, AVG, SUM, MIN, MAX
-- (a) COUNT: Total loans per member
SELECT m.member_id, m.name, COUNT(l.loan_id) AS total_loans
FROM member m
LEFT JOIN loan l ON l.member_id = m.member_id
GROUP BY m.member_id, m.name
ORDER BY total_loans DESC;

-- (b) AVG: Average loan duration in days for returned loans
SELECT ROUND(AVG(l.return_date - l.loan_date)::NUMERIC, 2) AS avg_loan_duration_days
FROM loan l
WHERE l.return_date IS NOT NULL;

-- (c) SUM: Total paid and unpaid fines
SELECT
    COALESCE(SUM(amount) FILTER (WHERE paid = TRUE), 0.00) AS total_paid_fines_egp,
    COALESCE(SUM(amount) FILTER (WHERE paid = FALSE), 0.00) AS total_unpaid_fines_egp
FROM fine;

-- (d) MIN / MAX: Earliest and latest due dates among active loans
SELECT
    MIN(due_date) AS earliest_active_due_date,
    MAX(due_date) AS latest_active_due_date
FROM loan
WHERE return_date IS NULL;

-- 2.3 GROUP BY + HAVING: Categories with more than 5 loans in a calendar month
SELECT
    DATE_TRUNC('month', l.loan_date)::DATE AS loan_month,
    c.name AS category_name,
    COUNT(l.loan_id) AS loan_count
FROM loan l
JOIN copy cp ON cp.copy_id = l.copy_id
JOIN book b ON b.book_id = cp.book_id
JOIN category c ON c.category_id = b.category_id
GROUP BY DATE_TRUNC('month', l.loan_date), c.category_id, c.name
HAVING COUNT(l.loan_id) > 5
ORDER BY loan_month DESC, loan_count DESC;

-- 2.4 Subqueries:
-- (a) Members who have never borrowed a book
SELECT m.member_id, m.name, m.email, m.join_date
FROM member m
WHERE m.deleted_at IS NULL
  AND NOT EXISTS (
      SELECT 1 FROM loan l WHERE l.member_id = m.member_id
  );

-- (b) Books that have never had any copy loaned
SELECT b.book_id, b.isbn, b.title
FROM book b
WHERE b.deleted_at IS NULL
  AND NOT EXISTS (
      SELECT 1
      FROM copy cp
      JOIN loan l ON l.copy_id = cp.copy_id
      WHERE cp.book_id = b.book_id
  );

-- ============================================================================
-- SECTION 3: FIVE OPERATIONAL & ADMIN REPORTS
-- ============================================================================

-- Report 1: Overdue Loans ordered by days_late DESC
SELECT *
FROM overdue_loans
ORDER BY days_late DESC, loan_id ASC;

-- Report 2: Unpaid Fines per Member
SELECT
    m.member_id,
    m.name AS member_name,
    m.email,
    COUNT(f.fine_id) AS unpaid_fine_count,
    SUM(f.amount) AS total_unpaid_egp
FROM member m
JOIN loan l ON l.member_id = m.member_id
JOIN fine f ON f.loan_id = l.loan_id
WHERE f.paid = FALSE
GROUP BY m.member_id, m.name, m.email
ORDER BY total_unpaid_egp DESC;

-- Report 3: Top 10 Most Borrowed Books
SELECT
    b.book_id,
    b.isbn,
    b.title,
    COUNT(l.loan_id) AS borrow_count
FROM book b
JOIN copy cp ON cp.book_id = b.book_id
JOIN loan l ON l.copy_id = cp.copy_id
WHERE b.deleted_at IS NULL
GROUP BY b.book_id, b.isbn, b.title
ORDER BY borrow_count DESC, b.title ASC
LIMIT 10;

-- Report 4: Loans per Category per Month
SELECT
    TO_CHAR(DATE_TRUNC('month', l.loan_date), 'YYYY-MM') AS month,
    c.name AS category_name,
    COUNT(l.loan_id) AS total_loans
FROM loan l
JOIN copy cp ON cp.copy_id = l.copy_id
JOIN book b ON b.book_id = cp.book_id
JOIN category c ON c.category_id = b.category_id
GROUP BY DATE_TRUNC('month', l.loan_date), c.name
ORDER BY month DESC, total_loans DESC;

-- Report 5: Copies Currently Available per Title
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
