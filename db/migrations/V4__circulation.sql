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
