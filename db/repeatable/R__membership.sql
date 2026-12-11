-- ============================================================================
-- Membership rules and views.
-- Error codes: P0007 cannot delete a member with books on loan
-- ============================================================================

-- A member cannot be deleted while they still have books
CREATE OR REPLACE FUNCTION fn_trg_before_member_delete()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_on_loan INTEGER;
BEGIN
    SELECT COUNT(*) INTO v_on_loan
      FROM loan
     WHERE member_id = OLD.member_id
       AND return_date IS NULL;

    IF v_on_loan > 0 THEN
        RAISE EXCEPTION 'Member % has % active loans', OLD.member_id, v_on_loan
            USING ERRCODE = 'P0007',
                  DETAIL = format('This member cannot be deleted: %s books are still on loan.', v_on_loan);
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_before_member_delete ON member;
CREATE TRIGGER trg_before_member_delete
BEFORE UPDATE OF deleted_at ON member
FOR EACH ROW
WHEN (OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL)
EXECUTE FUNCTION fn_trg_before_member_delete();

-- Every loan with book, issuer and fine details
CREATE OR REPLACE VIEW member_loan_history AS
SELECT
    l.loan_id,
    l.member_id,
    m.name AS member_name,
    b.book_id,
    b.title AS book_title,
    b.isbn,
    cp.copy_id,
    ua.name AS issued_by_staff,
    l.loan_date,
    l.due_date,
    l.return_date,
    l.renewal_count,
    COALESCE(f.amount, 0.00) AS fine_amount,
    f.paid AS fine_paid
FROM loan l
JOIN member m ON m.member_id = l.member_id
JOIN copy cp ON cp.copy_id = l.copy_id
JOIN book b ON b.book_id = cp.book_id
JOIN user_account ua ON ua.user_id = l.issued_by
LEFT JOIN fine f ON f.loan_id = l.loan_id;
