BEGIN;

-- Empty all tables and restart the ID counters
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
    member
RESTART IDENTITY CASCADE;

-- ============================================================================
-- CATALOG
-- ============================================================================

-- Categories
INSERT INTO category (name) VALUES
    ('Computer Science'),       -- 1
    ('Software Engineering'),   -- 2
    ('Classic Literature'),     -- 3
    ('History & Civilization'), -- 4
    ('Philosophy'),             -- 5
    ('Mathematics');            -- 6

-- Publishers
INSERT INTO publisher (name) VALUES
    ('O''Reilly Media'),              -- 1
    ('Addison-Wesley Professional'),  -- 2
    ('MIT Press'),                    -- 3
    ('AUC Press (Cairo)'),            -- 4
    ('Penguin Classics'),             -- 5
    ('Princeton University Press');   -- 6

-- Authors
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
    ('Ibn Khaldun'),              -- 10
    ('Thomas H. Cormen'),         -- 11
    ('Joshua Bloch'),             -- 12
    ('Homer'),                    -- 13
    ('Marcus Aurelius'),          -- 14
    ('George Pólya');             -- 15

-- Books. Book IDs follow the order below.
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

-- Page count, rating, language, edition and summary of each book
UPDATE book SET page_count = 616, rating = 4.9, language = 'English', edition = '1st Edition',
    description = 'A comprehensive guide to the principles behind reliable, scalable, and maintainable data systems—covering replication, partitioning, consensus, batch processing, and stream architectures.'
 WHERE isbn = '978-1449373320';
UPDATE book SET page_count = 464, rating = 4.7, language = 'English', edition = '1st Edition',
    description = 'Practical principles, patterns, and case studies for writing readable, maintainable, and defect-free software through disciplined agile craftsmanship and continuous refactoring.'
 WHERE isbn = '978-0132350884';
UPDATE book SET page_count = 395, rating = 4.8, language = 'English', edition = 'Hardcover Classic',
    description = 'The seminal Gang of Four catalog of 23 creational, structural, and behavioral object-oriented design patterns that form the foundation of modern software architecture.'
 WHERE isbn = '978-0201633610';
UPDATE book SET page_count = 657, rating = 4.9, language = 'English', edition = '2nd Edition',
    description = 'MIT’s legendary "Wizard Book" exploring abstraction, recursion, state, metalinguistic interpreters, and register machines to reveal the deep structure of computation.'
 WHERE isbn = '978-0262510875';
UPDATE book SET page_count = 512, rating = 4.8, language = 'English / Arabic Trans.', edition = 'AUC Press Edition',
    description = 'Volume One of Nobel laureate Naguib Mahfouz’s masterwork Cairo Trilogy, chronicling the Abd al-Jawad family in historic Islamic Cairo amid the social currents of 1917–1919.'
 WHERE isbn = '978-9774164941';
UPDATE book SET page_count = 448, rating = 4.7, language = 'English / Arabic Trans.', edition = 'Centennial Edition',
    description = 'An allegorical masterpiece tracing generations of a Cairo alleyway as they struggle against tyranny, injustice, and the search for transcendent meaning and scientific truth.'
 WHERE isbn = '978-9774165009';
UPDATE book SET page_count = 512, rating = 4.9, language = 'English', edition = 'Princeton Classics',
    description = 'Ibn Khaldun’s fourteenth-century magnum opus laying the foundations of historiography, sociology, economics, and the rise and decline of civilizations through social cohesion (Asabiyyah).'
 WHERE isbn = '978-0691166285';
UPDATE book SET page_count = 1312, rating = 4.9, language = 'English', edition = '4th Edition',
    description = 'The authoritative reference on algorithm design and mathematical complexity analysis, covering graph algorithms, dynamic programming, amortized analysis, and NP-completeness.'
 WHERE isbn = '978-0262046305';
UPDATE book SET page_count = 416, rating = 4.8, language = 'English', edition = '3rd Edition',
    description = 'Ninety indispensable rules and best practices for mastering the Java platform, covering generics, concurrency, lambdas, streams, and robust API design.'
 WHERE isbn = '978-0134685991';
UPDATE book SET page_count = 560, rating = 4.8, language = 'English', edition = 'Penguin Classics',
    description = 'Homer’s immortal epic of Odysseus’s ten-year voyage home to Ithaca after the fall of Troy, in Robert Fagles’s acclaimed Penguin Classics translation.'
 WHERE isbn = '978-0140449136';
UPDATE book SET page_count = 304, rating = 4.9, language = 'English', edition = 'Penguin Classics',
    description = 'The private Stoic reflections of Roman Emperor Marcus Aurelius on duty, resilience, mortality, and rational harmony with nature.'
 WHERE isbn = '978-0140449266';
UPDATE book SET page_count = 288, rating = 4.8, language = 'English', edition = 'Expanded Princeton Edition',
    description = 'George Pólya’s timeless treatise on heuristic problem-solving methods, mathematical discovery, and structured reasoning across science and engineering.'
 WHERE isbn = '978-0691125886';

-- Book authors as (book_id, author_id). Books 3 and 4 have several authors.
INSERT INTO book_author (book_id, author_id) VALUES
    (1, 1),
    (2, 2),
    (3, 3), (3, 4), (3, 5), (3, 6), -- Gang of Four (4 authors)
    (4, 7), (4, 8),                 -- Abelson & Sussman (2 authors)
    (5, 9),
    (6, 9),
    (7, 10),
    (8, 11),                        -- Introduction to Algorithms: Cormen
    (9, 12),                        -- Effective Java: Bloch
    (10, 13),                       -- The Odyssey: Homer
    (11, 14),                       -- Meditations: Marcus Aurelius
    (12, 15);                       -- How to Solve It: Pólya

-- Physical copies. All start on the shelf
-- except the lost one; loans and holds below change the status of the others.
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

-- ============================================================================
-- PEOPLE
-- ============================================================================

-- Members
INSERT INTO member (name, phone, join_date, membership_expiry) VALUES
    ('Omar Farouk',    '+20-100-555-0101', '2025-09-01', '2027-09-01'), -- 1 (5 open loans)
    ('Nadia Hassan',   '+20-100-555-0102', '2025-10-15', '2027-10-15'), -- 2
    ('Youssef Adel',   '+20-100-555-0103', '2026-01-10', '2027-01-10'), -- 3
    ('Salma Mahmoud',  '+20-100-555-0104', '2026-02-01', '2027-02-01'), -- 4
    ('Hossam Zaki',    '+20-100-555-0105', '2026-03-12', '2027-03-12'), -- 5
    ('Laila Nabil',    '+20-100-555-0106', '2026-04-20', '2027-04-20'), -- 6
    ('Mona Shawky',    '+20-100-555-0107', '2026-05-05', '2027-05-05'), -- 7
    ('Ramy Lotfy',     '+20-100-555-0108', '2026-06-01', '2027-06-01'), -- 8
    ('Sherif Kamel',   '+20-100-555-0109', '2025-08-01', '2026-08-01'), -- 9 (membership expired)
    ('Dina Gamil',     '+20-100-555-0110', '2026-09-01', '2027-09-01'); -- 10 (never borrowed)

-- User accounts (13: 2 staff, 1 admin, 10 members)
-- Staff come first so that user IDs 1-3 can be used as loan issuers below.
-- Every password_hash is the bcrypt hash of Library@2026.
INSERT INTO user_account (email, password_hash, role, member_id, name, job_title, is_active) VALUES
    ('amira.staff@library.edu',   '$2b$10$wqBki/4eG.nRsY7ik7Q/CehquJTgvezrNJawA65Kd3Y0zIEBArxsi', 'staff',  NULL, 'Amira El-Sayed', 'Senior Librarian',      TRUE), -- User 1
    ('karim.staff@library.edu',   '$2b$10$wqBki/4eG.nRsY7ik7Q/CehquJTgvezrNJawA65Kd3Y0zIEBArxsi', 'staff',  NULL, 'Karim Mansour',  'Circulation Librarian', TRUE), -- User 2
    ('admin@library.edu',         '$2b$10$wqBki/4eG.nRsY7ik7Q/CehquJTgvezrNJawA65Kd3Y0zIEBArxsi', 'admin',  NULL, 'Tarek Ibrahim',  'Library Administrator', TRUE), -- User 3
    ('omar.farouk@example.com',   '$2b$10$wqBki/4eG.nRsY7ik7Q/CehquJTgvezrNJawA65Kd3Y0zIEBArxsi', 'member', 1, NULL, NULL, TRUE),
    ('nadia.hassan@example.com',  '$2b$10$wqBki/4eG.nRsY7ik7Q/CehquJTgvezrNJawA65Kd3Y0zIEBArxsi', 'member', 2, NULL, NULL, TRUE),
    ('youssef.adel@example.com',  '$2b$10$wqBki/4eG.nRsY7ik7Q/CehquJTgvezrNJawA65Kd3Y0zIEBArxsi', 'member', 3, NULL, NULL, TRUE),
    ('salma.mahmoud@example.com', '$2b$10$wqBki/4eG.nRsY7ik7Q/CehquJTgvezrNJawA65Kd3Y0zIEBArxsi', 'member', 4, NULL, NULL, TRUE),
    ('hossam.zaki@example.com',   '$2b$10$wqBki/4eG.nRsY7ik7Q/CehquJTgvezrNJawA65Kd3Y0zIEBArxsi', 'member', 5, NULL, NULL, TRUE),
    ('laila.nabil@example.com',   '$2b$10$wqBki/4eG.nRsY7ik7Q/CehquJTgvezrNJawA65Kd3Y0zIEBArxsi', 'member', 6, NULL, NULL, TRUE),
    ('mona.shawky@example.com',   '$2b$10$wqBki/4eG.nRsY7ik7Q/CehquJTgvezrNJawA65Kd3Y0zIEBArxsi', 'member', 7, NULL, NULL, TRUE),
    ('ramy.lotfy@example.com',    '$2b$10$wqBki/4eG.nRsY7ik7Q/CehquJTgvezrNJawA65Kd3Y0zIEBArxsi', 'member', 8, NULL, NULL, TRUE),
    ('sherif.kamel@example.com',  '$2b$10$wqBki/4eG.nRsY7ik7Q/CehquJTgvezrNJawA65Kd3Y0zIEBArxsi', 'member', 9, NULL, NULL, TRUE),
    ('dina.gamil@example.com',    '$2b$10$wqBki/4eG.nRsY7ik7Q/CehquJTgvezrNJawA65Kd3Y0zIEBArxsi', 'member', 10, NULL, NULL, TRUE);

-- ============================================================================
-- LOAN HISTORY
-- ============================================================================

-- Returned on time (loans 1-9)
-- Loans 1-6 put more than 5 Computer Science loans in October 2026, which the
-- GROUP BY ... HAVING report needs.
INSERT INTO loan (copy_id, member_id, issued_by, loan_date, due_date, return_date, renewal_count) VALUES
    (1,  2, 1, '2026-10-01', '2026-10-15', '2026-10-12', 0), -- 1 (Cat 1, Oct)
    (2,  3, 1, '2026-10-02', '2026-10-16', '2026-10-14', 0), -- 2 (Cat 1, Oct)
    (7,  4, 2, '2026-10-03', '2026-10-17', '2026-10-15', 0), -- 3 (Cat 1, Oct)
    (8,  5, 2, '2026-10-04', '2026-10-18', '2026-10-16', 0), -- 4 (Cat 1, Oct)
    (13, 6, 1, '2026-10-05', '2026-10-19', '2026-10-18', 0), -- 5 (Cat 1, Oct)
    (14, 7, 2, '2026-10-06', '2026-10-20', '2026-10-19', 0), -- 6 (Cat 1, Oct -> 6th CS loan)
    (3,  8, 1, '2026-09-01', '2026-09-15', '2026-09-10', 0), -- 7 (Cat 2, Sep)
    (5,  2, 2, '2026-09-05', '2026-09-19', '2026-09-18', 0), -- 8 (Cat 2, Sep)
    (9,  3, 1, '2026-09-10', '2026-09-24', '2026-09-22', 0); -- 9 (Cat 3, Sep)

-- Returned late (loans 10-14)
-- Inserted as open, then returned by the UPDATEs below, so that the return
-- trigger creates the 5 fines (5 EGP per day, capped at 100 EGP).
INSERT INTO loan (copy_id, member_id, issued_by, loan_date, due_date, return_date) VALUES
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

-- Two fines are paid, three are still owed
UPDATE fine SET paid = TRUE WHERE loan_id IN (10, 14);

-- ============================================================================
-- OPEN ACTIVITY
-- ============================================================================

-- Open loans (loans 15-24), created through issue_loan() so its rules apply
-- Arguments: member_id, copy_id, issuing user_id, loan date. Due 14 days later.

-- Member 1 reaches the limit of 5 open loans
SELECT issue_loan(1, 1, 1, '2026-11-05'); -- Loan 15
SELECT issue_loan(1, 3, 1, '2026-11-06'); -- Loan 16
SELECT issue_loan(1, 5, 1, '2026-11-07'); -- Loan 17
SELECT issue_loan(1, 7, 2, '2026-11-08'); -- Loan 18
SELECT issue_loan(1, 9, 2, '2026-11-09'); -- Loan 19

-- Already overdue in mid-November 2026 (no fine row until returned)
SELECT issue_loan(2, 2,  1, '2026-10-15'); -- Loan 20 (Due 2026-10-29)
SELECT issue_loan(3, 4,  1, '2026-10-20'); -- Loan 21 (Due 2026-11-03)
SELECT issue_loan(4, 11, 2, '2026-10-25'); -- Loan 22 (Due 2026-11-08)

-- Not yet due in mid-November 2026
SELECT issue_loan(5, 12, 1, '2026-11-10'); -- Loan 23 (Due 2026-11-24)
SELECT issue_loan(6, 15, 2, '2026-11-11'); -- Loan 24 (Due 2026-11-25)

-- Reservations: three waiting, one ready
-- for pickup, one already collected
INSERT INTO reservation (book_id, member_id, reservation_date, ready_at, expires_at, status) VALUES
    (1, 7, '2026-11-10 10:00:00+02', NULL, NULL, 'queued'),
    (1, 8, '2026-11-11 14:30:00+02', NULL, NULL, 'queued'),
    (3, 4, '2026-11-12 09:00:00+02', '2026-11-13 12:00:00+02', '2026-11-16 12:00:00+02', 'ready'),
    (2, 6, '2026-11-12 16:15:00+02', NULL, NULL, 'queued'),
    (4, 2, '2026-10-01 11:00:00+02', '2026-10-05 09:00:00+02', '2026-10-08 09:00:00+02', 'fulfilled');

-- Set aside copy 6 for the ready hold on book 3
UPDATE copy SET status = 'reserved' WHERE copy_id = 6;

COMMIT;
