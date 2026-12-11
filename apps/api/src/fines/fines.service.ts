import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.module';
import type { AuthUser, FineRecord, WaiveFineDto } from '@library-lms/shared';

@Injectable()
export class FinesService {
  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {}

  async listFines(
    requester: AuthUser,
    unpaidOnly?: boolean,
  ): Promise<FineRecord[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (requester.role === 'member') {
      params.push(requester.memberId);
      conditions.push(`l.member_id = $${params.length}`);
    }

    if (unpaidOnly) {
      conditions.push(`f.paid = FALSE`);
    }

    const where =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const { rows } = await this.db.query<{
      fine_id: number;
      loan_id: number;
      member_id: number;
      member_name: string;
      member_email: string | null;
      book_title: string;
      due_date: string;
      return_date: string | null;
      amount: string;
      paid: boolean;
    }>(
      `SELECT
         f.fine_id,
         f.loan_id,
         m.member_id,
         m.name AS member_name,
         ua.email AS member_email,
         b.title AS book_title,
         TO_CHAR(l.due_date, 'YYYY-MM-DD') AS due_date,
         TO_CHAR(l.return_date, 'YYYY-MM-DD') AS return_date,
         f.amount,
         f.paid
       FROM fine f
       JOIN loan l ON l.loan_id = f.loan_id
       JOIN member m ON m.member_id = l.member_id
       LEFT JOIN user_account ua ON ua.member_id = m.member_id
       JOIN copy cp ON cp.copy_id = l.copy_id
       JOIN book b ON b.book_id = cp.book_id
       ${where}
       ORDER BY f.paid ASC, f.fine_id DESC`,
      params,
    );

    return rows.map((r) => ({
      fineId: r.fine_id,
      loanId: r.loan_id,
      memberId: r.member_id,
      memberName: r.member_name,
      memberEmail: r.member_email,
      bookTitle: r.book_title,
      dueDate: r.due_date,
      returnDate: r.return_date,
      amount: Number(r.amount),
      paid: r.paid,
    }));
  }

  async payFine(fineId: number): Promise<{ fineId: number; paid: boolean }> {
    const { rows } = await this.db.query<{ fine_id: number; paid: boolean }>(
      `UPDATE fine SET paid = TRUE WHERE fine_id = $1 RETURNING fine_id, paid`,
      [fineId],
    );
    if (!rows[0]) {
      throw new NotFoundException(`Fine ${fineId} not found.`);
    }
    return { fineId: rows[0].fine_id, paid: rows[0].paid };
  }

  async waiveOrAdjustFine(
    fineId: number,
    dto: WaiveFineDto,
  ): Promise<{ fineId: number; amount: number; paid: boolean }> {
    const nextAmount = dto.amount ?? 0;
    const nextPaid = dto.paid ?? true;
    const { rows } = await this.db.query<{
      fine_id: number;
      amount: string;
      paid: boolean;
    }>(
      `UPDATE fine
          SET amount = $1,
              paid = $2
        WHERE fine_id = $3
        RETURNING fine_id, amount, paid`,
      [nextAmount, nextPaid, fineId],
    );
    if (!rows[0]) {
      throw new NotFoundException(`Fine ${fineId} not found.`);
    }
    return {
      fineId: rows[0].fine_id,
      amount: Number(rows[0].amount),
      paid: rows[0].paid,
    };
  }
}
