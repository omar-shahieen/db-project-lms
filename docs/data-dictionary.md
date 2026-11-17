# Library Management System — Data Dictionary

## Custom PostgreSQL Enumerated Types

| Type Name | Allowed Values | Usage |
| :--- | :--- | :--- |
| `copy_status` | `'available'`, `'loaned'`, `'reserved'`, `'lost'` | Physical copy availability state (`copy.status`). |
| `account_role` | `'member'`, `'staff'`, `'admin'` | RBAC role (`user_account.role`). |
| `reservation_status` | `'queued'`, `'ready'`, `'fulfilled'`, `'expired'`, `'cancelled'` | Hold queue lifecycle (`reservation.status`). |

---

## Tables (12 Normalized Entities)

### 1. `category`
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `category_id` | `INTEGER` | `GENERATED ALWAYS AS IDENTITY PRIMARY KEY` | Surrogate key |
| `name` | `VARCHAR(100)` | `NOT NULL UNIQUE` | Subject category name |

### 2. `publisher`
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `publisher_id` | `INTEGER` | `GENERATED ALWAYS AS IDENTITY PRIMARY KEY` | Surrogate key |
| `name` | `VARCHAR(150)` | `NOT NULL` | Publisher name |

### 3. `author`
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `author_id` | `INTEGER` | `GENERATED ALWAYS AS IDENTITY PRIMARY KEY` | Surrogate key |
| `name` | `VARCHAR(150)` | `NOT NULL` | Author full name |
| `deleted_at` | `TIMESTAMPTZ` | Nullable | Soft-delete timestamp |

### 4. `book`
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `book_id` | `INTEGER` | `GENERATED ALWAYS AS IDENTITY PRIMARY KEY` | Surrogate key |
| `isbn` | `VARCHAR(20)` | `NOT NULL UNIQUE` | ISBN-10 or ISBN-13 |
| `title` | `VARCHAR(255)` | `NOT NULL` | Book title |
| `publication_year` | `INTEGER` | `CHECK (publication_year BETWEEN 1450 AND 2100)` | Year of publication |
| `category_id` | `INTEGER` | `NOT NULL REFERENCES category(category_id) ON UPDATE CASCADE` | Category FK |
| `publisher_id` | `INTEGER` | `NOT NULL REFERENCES publisher(publisher_id) ON UPDATE CASCADE` | Publisher FK |
| `deleted_at` | `TIMESTAMPTZ` | Nullable | Soft-delete timestamp |

### 5. `book_author`
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `book_id` | `INTEGER` | `PK, FK -> book(book_id) ON DELETE CASCADE ON UPDATE CASCADE` | Book FK |
| `author_id` | `INTEGER` | `PK, FK -> author(author_id) ON DELETE CASCADE ON UPDATE CASCADE` | Author FK |

### 6. `copy`
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `copy_id` | `INTEGER` | `GENERATED ALWAYS AS IDENTITY PRIMARY KEY` | Physical copy ID |
| `book_id` | `INTEGER` | `NOT NULL REFERENCES book(book_id) ON UPDATE CASCADE` | Title FK |
| `shelf_location` | `VARCHAR(50)` | `NOT NULL` | Call-number / shelf label |
| `status` | `copy_status` | `NOT NULL DEFAULT 'available'` | Current physical state |
| `deleted_at` | `TIMESTAMPTZ` | Nullable | Soft-delete timestamp |

### 7. `member`
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `member_id` | `INTEGER` | `GENERATED ALWAYS AS IDENTITY PRIMARY KEY` | Surrogate key |
| `name` | `VARCHAR(150)` | `NOT NULL` | Member full name |
| `email` | `VARCHAR(255)` | `NOT NULL UNIQUE` | Contact & login email |
| `phone` | `VARCHAR(30)` | Nullable | Phone number |
| `join_date` | `DATE` | `NOT NULL DEFAULT CURRENT_DATE` | Registration date |
| `membership_expiry` | `DATE` | `NOT NULL, CHECK (membership_expiry > join_date)` | Expiration date |
| `deleted_at` | `TIMESTAMPTZ` | Nullable | Soft-delete timestamp |

### 8. `staff`
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `staff_id` | `INTEGER` | `GENERATED ALWAYS AS IDENTITY PRIMARY KEY` | Surrogate key |
| `name` | `VARCHAR(150)` | `NOT NULL` | Staff full name |
| `role` | `VARCHAR(50)` | `NOT NULL` | Job title |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | Active employment flag |

### 9. `user_account`
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `user_id` | `INTEGER` | `GENERATED ALWAYS AS IDENTITY PRIMARY KEY` | Surrogate key |
| `email` | `VARCHAR(255)` | `NOT NULL UNIQUE` | Login email |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | Bcrypt password hash |
| `role` | `account_role` | `NOT NULL` | RBAC role (`member` \| `staff` \| `admin`) |
| `member_id` | `INTEGER` | `UNIQUE REFERENCES member(member_id) ON UPDATE CASCADE` | Linked member (if role = member) |
| `staff_id` | `INTEGER` | `UNIQUE REFERENCES staff(staff_id) ON UPDATE CASCADE` | Linked staff (if role in staff, admin) |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | Live login/session enabled flag |
| `must_change_password` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | Forces password update on first login |
| `failed_attempts` | `INTEGER` | `NOT NULL DEFAULT 0 CHECK (failed_attempts >= 0)` | Lockout counter (locks at 5) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Account creation timestamp |

- **Check `chk_account_entity_link`:** Enforces exclusive arc between `member_id` (when `role = 'member'`) and `staff_id` (when `role IN ('staff', 'admin')`).

### 10. `loan`
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `loan_id` | `INTEGER` | `GENERATED ALWAYS AS IDENTITY PRIMARY KEY` | Surrogate key |
| `copy_id` | `INTEGER` | `NOT NULL REFERENCES copy(copy_id) ON UPDATE CASCADE` | Physical copy FK |
| `member_id` | `INTEGER` | `NOT NULL REFERENCES member(member_id) ON UPDATE CASCADE` | Borrower FK |
| `staff_id` | `INTEGER` | `NOT NULL REFERENCES staff(staff_id) ON UPDATE CASCADE` | Issuing staff FK |
| `loan_date` | `DATE` | `NOT NULL DEFAULT CURRENT_DATE` | Checkout date |
| `due_date` | `DATE` | `NOT NULL, CHECK (due_date > loan_date)` | Due date (+14 days) |
| `return_date` | `DATE` | `Nullable, CHECK (return_date IS NULL OR return_date >= loan_date)` | Actual return date |
| `renewal_count` | `INTEGER` | `NOT NULL DEFAULT 0 CHECK (renewal_count BETWEEN 0 AND 1)` | Number of renewals (max 1) |

### 11. `fine`
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `fine_id` | `INTEGER` | `GENERATED ALWAYS AS IDENTITY PRIMARY KEY` | Surrogate key |
| `loan_id` | `INTEGER` | `NOT NULL UNIQUE REFERENCES loan(loan_id) ON UPDATE CASCADE` | 1:0..1 Loan FK |
| `amount` | `NUMERIC(8,2)` | `NOT NULL CHECK (amount >= 0.00 AND amount <= 100.00)` | 5 EGP/day, capped at 100 EGP |
| `paid` | `BOOLEAN` | `NOT NULL DEFAULT FALSE` | Settlement status |

### 12. `reservation`
| Column | Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `reservation_id` | `INTEGER` | `GENERATED ALWAYS AS IDENTITY PRIMARY KEY` | Surrogate key |
| `book_id` | `INTEGER` | `NOT NULL REFERENCES book(book_id) ON UPDATE CASCADE` | Reserved title FK |
| `member_id` | `INTEGER` | `NOT NULL REFERENCES member(member_id) ON UPDATE CASCADE` | Reserving member FK |
| `reservation_date` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Queue timestamp (FIFO) |
| `ready_at` | `TIMESTAMPTZ` | Nullable | Timestamp when copy became ready |
| `expires_at` | `TIMESTAMPTZ` | Nullable | Pickup deadline (`ready_at + 3 days`) |
| `status` | `reservation_status` | `NOT NULL DEFAULT 'queued'` | Reservation state |

---

## Performance Indexes

| Index Name | Table | Definition | Purpose |
| :--- | :--- | :--- | :--- |
| `idx_unique_active_copy_loan` | `loan` | `UNIQUE (copy_id) WHERE return_date IS NULL` | Guarantees at most 1 active loan per physical copy |
| `idx_book_title` | `book` | `(title) WHERE deleted_at IS NULL` | Catalog title search |
| `idx_book_isbn` | `book` | `(isbn) WHERE deleted_at IS NULL` | ISBN lookup |
| `idx_loan_member_id` | `loan` | `(member_id)` | Member loan history & active loan count |
| `idx_loan_due_date` | `loan` | `(due_date) WHERE return_date IS NULL` | Overdue loans report |
| `idx_copy_status` | `copy` | `(status) WHERE deleted_at IS NULL` | Available copy filtering |
| `idx_reservation_queue` | `reservation` | `(book_id, reservation_date) WHERE status IN ('queued', 'ready')` | FIFO reservation queue lookup |
