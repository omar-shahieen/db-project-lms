-- ============================================================================
-- Library settings: the single source for policy numbers and public details.
-- ============================================================================

-- Circulation policy: the single source for every loan, fine and hold limit
-- Dropped first: CREATE OR REPLACE cannot change a function's result columns
DROP FUNCTION IF EXISTS library_policy();
CREATE FUNCTION library_policy()
RETURNS TABLE (
    loan_period_days INTEGER,
    renewal_period_days INTEGER,
    max_active_loans INTEGER,
    max_renewals INTEGER,
    fine_per_day_egp NUMERIC,
    fine_cap_egp NUMERIC,
    hold_pickup_days INTEGER,
    membership_term_months INTEGER
)
LANGUAGE sql
STABLE
AS $$
    SELECT 14, 14, 5, 1, 5.00, 100.00, 3, 12;
$$;

-- Public details of the library, shown before sign-in
CREATE OR REPLACE FUNCTION library_info()
RETURNS TABLE (name TEXT)
LANGUAGE sql
STABLE
AS $$
    SELECT 'Suez Canal University Library'::TEXT;
$$;
