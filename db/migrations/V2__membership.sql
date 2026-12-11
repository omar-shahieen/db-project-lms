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
