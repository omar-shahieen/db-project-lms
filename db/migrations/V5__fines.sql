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
