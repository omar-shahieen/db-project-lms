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
    ('Computer Science'),       -- 1
    ('Software Engineering'),   -- 2
    ('Classic Literature'),     -- 3
    ('History & Civilization'), -- 4
    ('Philosophy'),             -- 5
    ('Mathematics');            -- 6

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
    ('978-0691166285', 'The Muqaddimah: An Introduction to History', 2015, 4, 6), -- 7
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
INSERT INTO copy (book_id, shelf_location, status) VALUES
    (1,  'CS-101-A1', 'available'), -- Copy 1
    (1,  'CS-101-A2', 'available'), -- Copy 2
    (2,  'SE-201-B1', 'available'), -- Copy 3
    (2,  'SE-201-B2', 'available'), -- Copy 4
    (3,  'SE-205-A1', 'available'), -- Copy 5
    (3,  'SE-205-A2', 'available'), -- Copy 6
    (4,  'CS-104-C1', 'available'), -- Copy 7
    (4,  'CS-104-C2', 'available'), -- Copy 8
    (5,  'LIT-301-A1', 'available'),-- Copy 9
    (5,  'LIT-301-A2', 'available'),-- Copy 10
    (6,  'LIT-302-B1', 'available'),-- Copy 11
    (7,  'HIS-401-A1', 'available'),-- Copy 12
    (8,  'CS-110-D1', 'available'), -- Copy 13
    (8,  'CS-110-D2', 'available'), -- Copy 14
    (9,  'SE-210-C1', 'available'), -- Copy 15
    (10, 'LIT-310-A1', 'available'),-- Copy 16
    (11, 'PHI-501-A1', 'lost'),     -- Copy 17 (Lost copy)
    (12, 'MAT-601-A1', 'available');-- Copy 18 (Book 12, never loaned)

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
INSERT INTO user_account (email, password_hash, role, member_id, staff_id, is_active, must_change_password, failed_attempts) VALUES
    ('admin@library.edu',         '$2b$10$wqBki/4eG.nRsY7ik7Q/CehquJTgvezrNJawA65Kd3Y0zIEBArxsi', 'admin',  NULL, 3, TRUE, FALSE, 0),
    ('amira.staff@library.edu',   '$2b$10$wqBki/4eG.nRsY7ik7Q/CehquJTgvezrNJawA65Kd3Y0zIEBArxsi', 'staff',  NULL, 1, TRUE, FALSE, 0),
    ('karim.staff@library.edu',   '$2b$10$wqBki/4eG.nRsY7ik7Q/CehquJTgvezrNJawA65Kd3Y0zIEBArxsi', 'staff',  NULL, 2, TRUE, FALSE, 0),
    ('omar.farouk@example.com',   '$2b$10$wqBki/4eG.nRsY7ik7Q/CehquJTgvezrNJawA65Kd3Y0zIEBArxsi', 'member', 1, NULL, TRUE, FALSE, 0),
    ('nadia.hassan@example.com',  '$2b$10$wqBki/4eG.nRsY7ik7Q/CehquJTgvezrNJawA65Kd3Y0zIEBArxsi', 'member', 2, NULL, TRUE, FALSE, 0),
    ('youssef.adel@example.com',  '$2b$10$wqBki/4eG.nRsY7ik7Q/CehquJTgvezrNJawA65Kd3Y0zIEBArxsi', 'member', 3, NULL, TRUE, FALSE, 0),
    ('salma.mahmoud@example.com', '$2b$10$wqBki/4eG.nRsY7ik7Q/CehquJTgvezrNJawA65Kd3Y0zIEBArxsi', 'member', 4, NULL, TRUE, FALSE, 0),
    ('hossam.zaki@example.com',   '$2b$10$wqBki/4eG.nRsY7ik7Q/CehquJTgvezrNJawA65Kd3Y0zIEBArxsi', 'member', 5, NULL, TRUE, FALSE, 0),
    ('laila.nabil@example.com',   '$2b$10$wqBki/4eG.nRsY7ik7Q/CehquJTgvezrNJawA65Kd3Y0zIEBArxsi', 'member', 6, NULL, TRUE, FALSE, 0),
    ('mona.shawky@example.com',   '$2b$10$wqBki/4eG.nRsY7ik7Q/CehquJTgvezrNJawA65Kd3Y0zIEBArxsi', 'member', 7, NULL, TRUE, FALSE, 0),
    ('ramy.lotfy@example.com',    '$2b$10$wqBki/4eG.nRsY7ik7Q/CehquJTgvezrNJawA65Kd3Y0zIEBArxsi', 'member', 8, NULL, TRUE, FALSE, 0),
    ('sherif.kamel@example.com',  '$2b$10$wqBki/4eG.nRsY7ik7Q/CehquJTgvezrNJawA65Kd3Y0zIEBArxsi', 'member', 9, NULL, TRUE, FALSE, 0),
    ('dina.gamil@example.com',    '$2b$10$wqBki/4eG.nRsY7ik7Q/CehquJTgvezrNJawA65Kd3Y0zIEBArxsi', 'member', 10, NULL, TRUE, TRUE, 0);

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
