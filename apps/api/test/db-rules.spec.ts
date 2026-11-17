import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { Pool } from 'pg';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const DATABASE_URL =
  process.env.DATABASE_URL ??
  'postgres://lms_user:lms_password@localhost:5432/lms_db';

describe('PostgreSQL Business Rules, Triggers & Constraints', () => {
  let pool: Pool;

  beforeAll(async () => {
    pool = new Pool({ connectionString: DATABASE_URL });
  });

  afterAll(async () => {
    await pool.end();
  });

  beforeEach(async () => {
    const seedSql = readFileSync(
      resolve(__dirname, '../../../db/seed/seed.sql'),
      'utf8',
    );
    await pool.query(seedSql);
  });

  it('1. issue_loan() transitions Copy.status to loaned via trigger', async () => {
    // Copy 18 (Book 12) is available; Member 10 (Dina) has 0 loans
    const res = await pool.query<{ issue_loan: number }>(
      `SELECT issue_loan(10, 18, 1, CURRENT_DATE) AS issue_loan`,
    );
    expect(res.rows[0].issue_loan).toBeGreaterThan(24);

    const cp = await pool.query<{ status: string }>(
      `SELECT status FROM copy WHERE copy_id = 18`,
    );
    expect(cp.rows[0].status).toBe('loaned');
  });

  it('2. Returning a loan 6 days late sets Copy.status to available and inserts Fine of 30.00 EGP', async () => {
    // Loan 23: copy 12 (Book 7, no queued reservations), due_date = 2026-11-24
    const res = await pool.query<{ due_date: string }>(
      `UPDATE loan
          SET return_date = due_date + 6
        WHERE loan_id = 23
        RETURNING due_date::TEXT`,
    );
    expect(res.rowCount).toBe(1);

    const cp = await pool.query<{ status: string }>(
      `SELECT status FROM copy WHERE copy_id = 12`,
    );
    expect(cp.rows[0].status).toBe('available');

    const fine = await pool.query<{ amount: string; paid: boolean }>(
      `SELECT amount, paid FROM fine WHERE loan_id = 23`,
    );
    expect(Number(fine.rows[0].amount)).toBe(30);
    expect(fine.rows[0].paid).toBe(false);
  });

  it('3. Returning a loan 30 days late caps the fine at 100.00 EGP', async () => {
    await pool.query(
      `UPDATE loan SET return_date = due_date + 30 WHERE loan_id = 23`,
    );
    const fine = await pool.query<{ amount: string }>(
      `SELECT amount FROM fine WHERE loan_id = 23`,
    );
    expect(Number(fine.rows[0].amount)).toBe(100);
  });

  it('4. Attempting a 6th active loan fails with SQLSTATE P0002 and leaves Copy untouched', async () => {
    // Member 1 already holds 5 active loans; Copy 18 is available
    await expect(
      pool.query(`SELECT issue_loan(1, 18, 1, CURRENT_DATE)`),
    ).rejects.toMatchObject({ code: 'P0002' });

    const cp = await pool.query<{ status: string }>(
      `SELECT status FROM copy WHERE copy_id = 18`,
    );
    expect(cp.rows[0].status).toBe('available');
  });

  it('5. Issuing a loan to an expired member fails with SQLSTATE P0001', async () => {
    // Member 9 (Sherif) expired on 2026-08-01
    await expect(
      pool.query(`SELECT issue_loan(9, 18, 1, CURRENT_DATE)`),
    ).rejects.toMatchObject({ code: 'P0001' });
  });

  it('6. Returning a copy with a queued reservation transitions Copy.status to reserved and sets expires_at to +3 days', async () => {
    // Loan 20 is Copy 2 (Book 1), which has queued reservations (res 1 & 2)
    await pool.query(
      `UPDATE loan SET return_date = CURRENT_DATE WHERE loan_id = 20`,
    );

    const cp = await pool.query<{ status: string }>(
      `SELECT status FROM copy WHERE copy_id = 2`,
    );
    expect(cp.rows[0].status).toBe('reserved');

    const res = await pool.query<{
      status: string;
      ready_at: Date | null;
      expires_at: Date | null;
    }>(`SELECT status, ready_at, expires_at FROM reservation WHERE reservation_id = 1`);
    expect(res.rows[0].status).toBe('ready');
    expect(res.rows[0].ready_at).not.toBeNull();
    expect(res.rows[0].expires_at).not.toBeNull();
    const diffDays =
      (res.rows[0].expires_at!.getTime() - res.rows[0].ready_at!.getTime()) /
      (1000 * 60 * 60 * 24);
    expect(Math.round(diffDays)).toBe(3);
  });

  it('7. CHECK constraints reject due_date <= loan_date and Fine.amount < 0', async () => {
    await expect(
      pool.query(
        `INSERT INTO loan (copy_id, member_id, staff_id, loan_date, due_date)
         VALUES (18, 10, 1, '2026-11-17', '2026-11-17')`,
      ),
    ).rejects.toMatchObject({ code: '23514' });

    await expect(
      pool.query(
        `INSERT INTO fine (loan_id, amount, paid) VALUES (1, -5.00, FALSE)`,
      ),
    ).rejects.toMatchObject({ code: '23514' });
  });
});
