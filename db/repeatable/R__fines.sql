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
