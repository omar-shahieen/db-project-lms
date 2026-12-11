-- ============================================================================
-- Reservations: the hold queue for a title. Needs the catalog and membership tables.
-- Table: reservation
-- ============================================================================

-- Life cycle of a hold on a title
CREATE TYPE reservation_status AS ENUM (
    'queued',     -- waiting for a copy to be returned
    'ready',      -- a copy is held, waiting for pickup
    'fulfilled',  -- the member borrowed the copy
    'expired',    -- not picked up in time
    'cancelled'   -- withdrawn
);

-- reservation - a member's place in the queue for a title
-- ready_at and expires_at are set when a copy becomes held for pickup.
CREATE TABLE reservation (
    reservation_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    book_id INTEGER NOT NULL REFERENCES book (book_id) ON UPDATE CASCADE,
    member_id INTEGER NOT NULL REFERENCES member (member_id) ON UPDATE CASCADE,
    reservation_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ready_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    status reservation_status NOT NULL DEFAULT 'queued'
);

-- Hold queue: open holds of a title in the order they were placed
CREATE INDEX idx_reservation_queue ON reservation (book_id, reservation_date)
WHERE
    status IN ('queued', 'ready');
