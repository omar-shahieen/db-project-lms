-- ============================================================================
-- Circulation: issue, renew and return.
-- Error codes: P0001 membership inactive or expired, P0002 loan limit reached,
--              P0003 copy unavailable, P0004 loan cannot be renewed
-- ============================================================================

-- Lend a copy. Checks the staff account, membership, loan limit and copy status.
CREATE OR REPLACE FUNCTION issue_loan(
    p_member_id INTEGER,
    p_copy_id INTEGER,
    p_issued_by INTEGER,
    p_loan_date DATE DEFAULT CURRENT_DATE
)
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_expiry DATE;
    v_member_deleted TIMESTAMPTZ;
    v_active_loans INTEGER;
    v_copy_status copy_status;
    v_copy_book_id INTEGER;
    v_copy_deleted TIMESTAMPTZ;
    v_ready_res_id INTEGER;
    v_new_loan_id INTEGER;
    v_policy RECORD;
BEGIN
    SELECT * INTO v_policy FROM library_policy();
    PERFORM expire_holds();

    -- Only an active staff or admin account may issue a loan
    IF NOT EXISTS (
        SELECT 1 FROM user_account
         WHERE user_id = p_issued_by
           AND role IN ('staff', 'admin')
           AND is_active
    ) THEN
        RAISE EXCEPTION 'Account % is not an active staff account', p_issued_by
            USING ERRCODE = '23514';
    END IF;

    -- Lock Member row
    SELECT membership_expiry, deleted_at
      INTO v_expiry, v_member_deleted
      FROM member
     WHERE member_id = p_member_id
       FOR UPDATE;

    IF NOT FOUND OR v_member_deleted IS NOT NULL THEN
        RAISE EXCEPTION 'Member % does not exist or is deactivated', p_member_id
            USING ERRCODE = 'P0001';
    END IF;

    IF v_expiry < p_loan_date THEN
        RAISE EXCEPTION 'Membership expired on %', v_expiry
            USING ERRCODE = 'P0001';
    END IF;

    -- Check the active loan limit
    SELECT COUNT(*)
      INTO v_active_loans
      FROM loan
     WHERE member_id = p_member_id
       AND return_date IS NULL;

    IF v_active_loans >= v_policy.max_active_loans THEN
        RAISE EXCEPTION 'Member % already has % active loans', p_member_id, v_active_loans
            USING ERRCODE = 'P0002',
                  DETAIL = format('This member already has %s active loans. Return a copy first.', v_active_loans);
    END IF;

    -- Lock Copy row
    SELECT status, book_id, deleted_at
      INTO v_copy_status, v_copy_book_id, v_copy_deleted
      FROM copy
     WHERE copy_id = p_copy_id
       FOR UPDATE;

    IF NOT FOUND OR v_copy_deleted IS NOT NULL THEN
        RAISE EXCEPTION 'Copy % does not exist', p_copy_id
            USING ERRCODE = 'P0003';
    END IF;

    -- Checked after the copy lock, so a title archived meanwhile is seen
    IF EXISTS (SELECT 1 FROM book WHERE book_id = v_copy_book_id AND deleted_at IS NOT NULL) THEN
        RAISE EXCEPTION 'Book of copy % is archived', p_copy_id
            USING ERRCODE = 'P0003';
    END IF;

    IF v_copy_status = 'reserved' THEN
        -- Allow only if this member has a ready hold on the title
        SELECT reservation_id
          INTO v_ready_res_id
          FROM reservation
         WHERE book_id = v_copy_book_id
           AND member_id = p_member_id
           AND status = 'ready'
           AND (expires_at IS NULL OR expires_at >= NOW())
           FOR UPDATE;

        IF v_ready_res_id IS NULL THEN
            RAISE EXCEPTION 'Copy % is reserved for another member', p_copy_id
                USING ERRCODE = 'P0003';
        END IF;

        UPDATE reservation
           SET status = 'fulfilled'
         WHERE reservation_id = v_ready_res_id;
    ELSIF v_copy_status <> 'available' THEN
        RAISE EXCEPTION 'Copy % is currently % and cannot be issued', p_copy_id, v_copy_status
            USING ERRCODE = 'P0003';
    END IF;

    -- Insert Loan; AFTER INSERT trigger sets copy status to 'loaned'
    INSERT INTO loan (copy_id, member_id, issued_by, loan_date, due_date)
    VALUES (p_copy_id, p_member_id, p_issued_by, p_loan_date, p_loan_date + v_policy.loan_period_days)
    RETURNING loan_id INTO v_new_loan_id;

    RETURN v_new_loan_id;
END;
$$;

-- Extend a loan. Refused if overdue, already renewed, or the title has a hold.
CREATE OR REPLACE FUNCTION renew_loan(p_loan_id INTEGER)
RETURNS loan
LANGUAGE plpgsql
AS $$
DECLARE
    v_loan loan%ROWTYPE;
    v_book_id INTEGER;
    v_has_reservation BOOLEAN;
    v_policy RECORD;
BEGIN
    SELECT * INTO v_policy FROM library_policy();
    SELECT * INTO v_loan FROM loan WHERE loan_id = p_loan_id FOR UPDATE;

    IF NOT FOUND OR v_loan.return_date IS NOT NULL OR v_loan.renewal_count >= v_policy.max_renewals OR CURRENT_DATE > v_loan.due_date THEN
        RAISE EXCEPTION 'Loan % is not eligible for renewal', p_loan_id
            USING ERRCODE = 'P0004';
    END IF;

    SELECT book_id INTO v_book_id FROM copy WHERE copy_id = v_loan.copy_id;

    SELECT EXISTS (
        SELECT 1 FROM reservation
         WHERE book_id = v_book_id
           AND status IN ('queued', 'ready')
    ) INTO v_has_reservation;

    IF v_has_reservation THEN
        RAISE EXCEPTION 'Cannot renew loan % because another member has reserved this title', p_loan_id
            USING ERRCODE = 'P0004';
    END IF;

    UPDATE loan
       SET due_date = due_date + v_policy.renewal_period_days,
           renewal_count = renewal_count + 1
     WHERE loan_id = p_loan_id
    RETURNING * INTO v_loan;

    RETURN v_loan;
END;
$$;

-- Loan created: mark the copy 'loaned'
CREATE OR REPLACE FUNCTION fn_trg_after_loan_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF NEW.return_date IS NULL THEN
        UPDATE copy
           SET status = 'loaned'
         WHERE copy_id = NEW.copy_id;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_after_loan_insert ON loan;
CREATE TRIGGER trg_after_loan_insert
AFTER INSERT ON loan
FOR EACH ROW
EXECUTE FUNCTION fn_trg_after_loan_insert();

-- Loan returned: hold the copy for the next in line or free it; fine if late
CREATE OR REPLACE FUNCTION fn_trg_after_loan_return()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_book_id INTEGER;
    v_next_res_id INTEGER;
    v_fine_amount NUMERIC(8, 2);
BEGIN
    SELECT book_id INTO v_book_id FROM copy WHERE copy_id = NEW.copy_id;

    -- Check if there is a queued reservation for this title
    SELECT reservation_id
      INTO v_next_res_id
      FROM reservation
     WHERE book_id = v_book_id
       AND status = 'queued'
     ORDER BY reservation_date ASC
     LIMIT 1
       FOR UPDATE;

    IF v_next_res_id IS NOT NULL THEN
        UPDATE reservation
           SET status = 'ready',
               ready_at = NOW(),
               expires_at = NOW() + make_interval(days => (SELECT hold_pickup_days FROM library_policy()))
         WHERE reservation_id = v_next_res_id;

        UPDATE copy
           SET status = 'reserved'
         WHERE copy_id = NEW.copy_id;
    ELSE
        UPDATE copy
           SET status = 'available'
         WHERE copy_id = NEW.copy_id;
    END IF;

    -- Auto-create fine row if returned after due_date
    IF NEW.return_date > NEW.due_date THEN
        v_fine_amount := calculate_fine(NEW.loan_id);
        INSERT INTO fine (loan_id, amount, paid)
        VALUES (NEW.loan_id, v_fine_amount, FALSE)
        ON CONFLICT (loan_id) DO NOTHING;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_after_loan_return ON loan;
CREATE TRIGGER trg_after_loan_return
AFTER UPDATE OF return_date ON loan
FOR EACH ROW
WHEN (OLD.return_date IS NULL AND NEW.return_date IS NOT NULL)
EXECUTE FUNCTION fn_trg_after_loan_return();
