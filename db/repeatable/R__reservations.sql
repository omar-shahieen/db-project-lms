-- ============================================================================
-- Reservations: the hold queue and held copies.
-- Error codes: P0001 membership, P0003 book not found,
--              P0005 a copy is free, P0006 member already holds the title
-- ============================================================================

-- Close ready holds whose pickup time has passed
CREATE OR REPLACE FUNCTION expire_holds()
RETURNS VOID
LANGUAGE sql
AS $$
    UPDATE reservation
       SET status = 'expired'
     WHERE status = 'ready'
       AND expires_at < NOW();
$$;

-- Join the hold queue. Only when no copy is free, and once per member and title.
CREATE OR REPLACE FUNCTION place_reservation(
    p_book_id INTEGER,
    p_member_id INTEGER
)
RETURNS INTEGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_expiry DATE;
    v_member_deleted TIMESTAMPTZ;
    v_book_exists BOOLEAN;
    v_has_available BOOLEAN;
    v_new_res_id INTEGER;
BEGIN
    PERFORM expire_holds();

    SELECT membership_expiry, deleted_at
      INTO v_expiry, v_member_deleted
      FROM member
     WHERE member_id = p_member_id
       FOR UPDATE;

    IF NOT FOUND OR v_member_deleted IS NOT NULL OR v_expiry < CURRENT_DATE THEN
        RAISE EXCEPTION 'Member % is inactive or expired', p_member_id
            USING ERRCODE = 'P0001';
    END IF;

    SELECT EXISTS (
        SELECT 1 FROM book WHERE book_id = p_book_id AND deleted_at IS NULL
    ) INTO v_book_exists;

    IF NOT v_book_exists THEN
        RAISE EXCEPTION 'Book % does not exist', p_book_id
            USING ERRCODE = 'P0003';
    END IF;

    SELECT EXISTS (
        SELECT 1 FROM copy
         WHERE book_id = p_book_id
           AND deleted_at IS NULL
           AND status = 'available'
    ) INTO v_has_available;

    IF v_has_available THEN
        RAISE EXCEPTION 'A copy of book % is currently available on shelf', p_book_id
            USING ERRCODE = 'P0005';
    END IF;

    -- One open hold per member and title. The member row locked above stops two
    -- simultaneous requests from both passing this check.
    IF EXISTS (
        SELECT 1 FROM reservation
         WHERE book_id = p_book_id
           AND member_id = p_member_id
           AND status IN ('queued', 'ready')
    ) THEN
        RAISE EXCEPTION 'Member % already has an open hold on book %', p_member_id, p_book_id
            USING ERRCODE = 'P0006';
    END IF;

    INSERT INTO reservation (book_id, member_id, status)
    VALUES (p_book_id, p_member_id, 'queued')
    RETURNING reservation_id INTO v_new_res_id;

    RETURN v_new_res_id;
END;
$$;

-- When a title has more held copies than ready holds, pass one on or free it
CREATE OR REPLACE FUNCTION fn_trg_release_held_copy()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_copy_id INTEGER;
    v_next_res_id INTEGER;
BEGIN
    SELECT copy_id INTO v_copy_id
      FROM copy
     WHERE book_id = OLD.book_id
       AND status = 'reserved'
     ORDER BY copy_id
     LIMIT 1
       FOR UPDATE;

    IF v_copy_id IS NULL OR
       (SELECT COUNT(*) FROM copy WHERE book_id = OLD.book_id AND status = 'reserved')
       <= (SELECT COUNT(*) FROM reservation WHERE book_id = OLD.book_id AND status = 'ready') THEN
        RETURN NULL;
    END IF;

    SELECT reservation_id INTO v_next_res_id
      FROM reservation
     WHERE book_id = OLD.book_id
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
    ELSE
        UPDATE copy
           SET status = 'available'
         WHERE copy_id = v_copy_id;
    END IF;

    RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_after_ready_hold_delete ON reservation;
CREATE TRIGGER trg_after_ready_hold_delete
AFTER DELETE ON reservation
FOR EACH ROW
WHEN (OLD.status = 'ready')
EXECUTE FUNCTION fn_trg_release_held_copy();

-- 'fulfilled' is excluded: issue_loan() hands that copy to the borrower
DROP TRIGGER IF EXISTS trg_after_ready_hold_end ON reservation;
CREATE TRIGGER trg_after_ready_hold_end
AFTER UPDATE OF status ON reservation
FOR EACH ROW
WHEN (OLD.status = 'ready' AND NEW.status IN ('expired', 'cancelled'))
EXECUTE FUNCTION fn_trg_release_held_copy();
