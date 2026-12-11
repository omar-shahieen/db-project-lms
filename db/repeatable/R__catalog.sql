-- ============================================================================
-- Catalog rules and views.
-- Error codes: P0007 cannot archive a title while copies are on loan
-- ============================================================================

-- A title cannot be archived while any of its copies is on loan: the desk would
-- no longer list them, so they could not be returned
CREATE OR REPLACE FUNCTION fn_trg_before_book_archive()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
    v_on_loan INTEGER;
BEGIN
    -- Wait for any loan being issued on these copies
    PERFORM 1 FROM copy WHERE book_id = OLD.book_id FOR UPDATE;

    SELECT COUNT(*) INTO v_on_loan
      FROM loan l
      JOIN copy cp ON cp.copy_id = l.copy_id
     WHERE cp.book_id = OLD.book_id
       AND l.return_date IS NULL;

    IF v_on_loan > 0 THEN
        RAISE EXCEPTION 'Book % has % copies on loan', OLD.book_id, v_on_loan
            USING ERRCODE = 'P0007',
                  DETAIL = format('This title cannot be archived: %s of its copies are on loan.', v_on_loan);
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_before_book_archive ON book;
CREATE TRIGGER trg_before_book_archive
BEFORE UPDATE OF deleted_at ON book
FOR EACH ROW
WHEN (OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL)
EXECUTE FUNCTION fn_trg_before_book_archive();

-- Every active title with its authors and copy counts
CREATE OR REPLACE VIEW available_books AS
SELECT
    b.book_id,
    b.isbn,
    b.title,
    b.publication_year,
    c.category_id,
    c.name AS category_name,
    p.publisher_id,
    p.name AS publisher_name,
    COALESCE(STRING_AGG(DISTINCT a.name, ', ' ORDER BY a.name), 'Unknown') AS authors,
    COUNT(DISTINCT cp.copy_id) FILTER (WHERE cp.deleted_at IS NULL) AS total_copies,
    COUNT(DISTINCT cp.copy_id) FILTER (WHERE cp.deleted_at IS NULL AND cp.status = 'available') AS available_copies
FROM book b
JOIN category c ON c.category_id = b.category_id
JOIN publisher p ON p.publisher_id = b.publisher_id
LEFT JOIN book_author ba ON ba.book_id = b.book_id
LEFT JOIN author a ON a.author_id = ba.author_id AND a.deleted_at IS NULL
LEFT JOIN copy cp ON cp.book_id = b.book_id
WHERE b.deleted_at IS NULL
GROUP BY b.book_id, c.category_id, p.publisher_id;
