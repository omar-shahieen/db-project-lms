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
        `INSERT INTO loan (copy_id, member_id, issued_by, loan_date, due_date)
         VALUES (18, 10, 1, '2026-11-17', '2026-11-17')`,
      ),
    ).rejects.toMatchObject({ code: '23514' });

    await expect(
      pool.query(
        `INSERT INTO fine (loan_id, amount, paid) VALUES (1, -5.00, FALSE)`,
      ),
    ).rejects.toMatchObject({ code: '23514' });
  });

  // Reservation 3 is the ready hold on Book 3, which holds Copy 6
  const copy6 = async () =>
    (await pool.query(`SELECT status FROM copy WHERE copy_id = 6`)).rows[0]
      .status;

  it('8. Cancelling a ready hold passes the copy to the next in line, or frees it', async () => {
    await pool.query(
      `INSERT INTO reservation (book_id, member_id) VALUES (3, 10)`,
    );

    await pool.query(`DELETE FROM reservation WHERE reservation_id = 3`);
    expect(await copy6()).toBe('reserved');

    await pool.query(
      `DELETE FROM reservation WHERE book_id = 3 AND status = 'ready'`,
    );
    expect(await copy6()).toBe('available');
  });

  it('9. expire_holds() expires an overdue ready hold and frees its copy', async () => {
    await pool.query(
      `UPDATE reservation SET expires_at = NOW() - INTERVAL '1 minute' WHERE reservation_id = 3`,
    );
    await pool.query(`SELECT expire_holds()`);

    const res = await pool.query(
      `SELECT status FROM reservation WHERE reservation_id = 3`,
    );
    expect(res.rows[0].status).toBe('expired');
    expect(await copy6()).toBe('available');
  });

  it('Each member with a ready hold can collect, whatever the queue order', async () => {
    // Member 4's hold on Book 3 holds Copy 6; member 10 queues behind them
    await pool.query(
      `UPDATE reservation SET expires_at = NOW() + INTERVAL '1 day' WHERE reservation_id = 3`,
    );
    await pool.query(
      `INSERT INTO reservation (book_id, member_id) VALUES (3, 10)`,
    );
    // Returning Copy 5 (loan 17) makes member 10's hold ready too
    await pool.query(
      `UPDATE loan SET return_date = CURRENT_DATE WHERE loan_id = 17`,
    );

    // The later member arrives first
    await pool.query(`SELECT issue_loan(10, 5, 1, CURRENT_DATE)`);
    await pool.query(`SELECT issue_loan(4, 6, 1, CURRENT_DATE)`);

    const holds = await pool.query(
      `SELECT status FROM reservation WHERE book_id = 3`,
    );
    expect(holds.rows).toEqual([
      { status: 'fulfilled' },
      { status: 'fulfilled' },
    ]);
  });

  it('A title or member with books on loan cannot be deleted', async () => {
    await expect(
      pool.query('UPDATE book SET deleted_at = NOW() WHERE book_id = 1'),
    ).rejects.toMatchObject({ code: 'P0007' });
    await expect(
      pool.query('UPDATE member SET deleted_at = NOW() WHERE member_id = 1'),
    ).rejects.toMatchObject({ code: 'P0007' });
  });

  it('A member cannot hold the same title twice, but can again after cancelling', async () => {
    // Book 9 has no available copy and no hold from member 10
    await pool.query('SELECT place_reservation(9, 10)');
    await expect(pool.query('SELECT place_reservation(9, 10)')).rejects.toMatchObject({
      code: 'P0006',
    });

    await pool.query(
      `UPDATE reservation SET status = 'cancelled' WHERE book_id = 9 AND member_id = 10`,
    );
    await expect(pool.query('SELECT place_reservation(9, 10)')).resolves.toBeDefined();
  });
});
