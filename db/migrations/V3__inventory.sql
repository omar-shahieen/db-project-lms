-- ============================================================================
-- Inventory: the physical copies on the shelves. Needs the catalog tables.
-- Table: copy
-- ============================================================================

-- State of one physical copy on or off the shelf
CREATE TYPE copy_status AS ENUM (
    'available',  -- on the shelf, can be issued
    'loaned',     -- out with a member
    'reserved',   -- held for the member next in the queue
    'lost'        -- missing, cannot circulate
);

-- copy - one physical item of a book (soft delete)
-- status is kept up to date by the loan and reservation triggers.
CREATE TABLE
copy (
    copy_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    book_id INTEGER NOT NULL REFERENCES book (book_id) ON UPDATE CASCADE,
    status copy_status NOT NULL DEFAULT 'available',
    deleted_at TIMESTAMPTZ
);

-- Inventory: find copies by status, for example all available copies
CREATE INDEX idx_copy_status ON
copy (status)
WHERE
    deleted_at IS NULL;
