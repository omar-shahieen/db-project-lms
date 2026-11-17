import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../database/database.module';
import type { AuthUser, IssueLoanDto, LoanRecord } from '@library-lms/shared';

@Injectable()
export class LoansService {
  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {}

  async listLoans(
    requester: AuthUser,
    filters: { memberId?: number; activeOnly?: boolean },
  ): Promise<LoanRecord[]> {
    const conditions: string[] = [];
    const params: unknown[] = [];

    if (requester.role === 'member') {
      params.push(requester.memberId);
      conditions.push(`mlh.member_id = $${params.length}`);
    } else if (filters.memberId) {
      params.push(filters.memberId);
      conditions.push(`mlh.member_id = $${params.length}`);
    }

    if (filters.activeOnly) {
      conditions.push(`mlh.return_date IS NULL`);
    }

    const where =
      conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const { rows } = await this.db.query<{
      loan_id: number;
      copy_id: number;
      shelf_location: string;
      book_id: number;
      book_title: string;
      isbn: string;
      member_id: number;
      member_name: string;
      issued_by_staff: string;
      loan_date: string;
      due_date: string;
      return_date: string | null;
      renewal_count: number;
      fine_amount: string;
      fine_paid: boolean | null;
    }>(
      `SELECT
         mlh.loan_id,
         mlh.copy_id,
         mlh.shelf_location,
         mlh.book_id,
         mlh.book_title,
         mlh.isbn,
         mlh.member_id,
         mlh.member_name,
         mlh.issued_by_staff,
         TO_CHAR(mlh.loan_date, 'YYYY-MM-DD') AS loan_date,
         TO_CHAR(mlh.due_date, 'YYYY-MM-DD') AS due_date,
         TO_CHAR(mlh.return_date, 'YYYY-MM-DD') AS return_date,
         mlh.renewal_count,
         mlh.fine_amount,
         mlh.fine_paid
       FROM member_loan_history mlh
       ${where}
       ORDER BY mlh.loan_date DESC, mlh.loan_id DESC`,
      params,
    );

    return rows.map((r) => ({
      loanId: r.loan_id,
      copyId: r.copy_id,
      shelfLocation: r.shelf_location,
      bookId: r.book_id,
      bookTitle: r.book_title,
      isbn: r.isbn,
      memberId: r.member_id,
      memberName: r.member_name,
      issuedByStaff: r.issued_by_staff,
      loanDate: r.loan_date,
      dueDate: r.due_date,
      returnDate: r.return_date,
      renewalCount: r.renewal_count,
      fineAmount: Number(r.fine_amount),
      finePaid: r.fine_paid,
    }));
  }

  async issueLoan(dto: IssueLoanDto, staffId: number): Promise<LoanRecord> {
    const loanId = await this.db.withTransaction(async (client) => {
      const res = await client.query<{ issue_loan: number }>(
        `SELECT issue_loan($1, $2, $3) AS issue_loan`,
        [dto.memberId, dto.copyId, staffId],
      );
      return res.rows[0].issue_loan;
    });

    const loans = await this.listSingleLoan(loanId);
    return loans;
  }

  async returnLoan(
    loanId: number,
  ): Promise<{ loan: LoanRecord; fineCreated: { amount: number } | null }> {
    const fineAmount = await this.db.withTransaction(async (client) => {
      const updated = await client.query<{ loan_id: number }>(
        `UPDATE loan
            SET return_date = CURRENT_DATE
          WHERE loan_id = $1 AND return_date IS NULL
          RETURNING loan_id`,
        [loanId],
      );
      if (updated.rowCount === 0) {
        throw new BadRequestException(
          `Loan ${loanId} does not exist or is already returned.`,
        );
      }

      const fineRes = await client.query<{ amount: string }>(
        `SELECT amount FROM fine WHERE loan_id = $1`,
        [loanId],
      );
      return fineRes.rows[0] ? Number(fineRes.rows[0].amount) : null;
    });

    const loan = await this.listSingleLoan(loanId);
    return {
      loan,
      fineCreated: fineAmount !== null ? { amount: fineAmount } : null,
    };
  }

  async renewLoan(loanId: number, requester: AuthUser): Promise<LoanRecord> {
    if (requester.role === 'member') {
      const check = await this.db.query<{ member_id: number }>(
        `SELECT member_id FROM loan WHERE loan_id = $1`,
        [loanId],
      );
      if (!check.rows[0]) {
        throw new NotFoundException(`Loan ${loanId} not found.`);
      }
      if (check.rows[0].member_id !== requester.memberId) {
        throw new ForbiddenException('You can only renew your own loans.');
      }
    }

    await this.db.withTransaction(async (client) => {
      await client.query(`SELECT * FROM renew_loan($1)`, [loanId]);
    });

    return this.listSingleLoan(loanId);
  }

  private async listSingleLoan(loanId: number): Promise<LoanRecord> {
    const { rows } = await this.db.query<{
      loan_id: number;
      copy_id: number;
      shelf_location: string;
      book_id: number;
      book_title: string;
      isbn: string;
      member_id: number;
      member_name: string;
      issued_by_staff: string;
      loan_date: string;
      due_date: string;
      return_date: string | null;
      renewal_count: number;
      fine_amount: string;
      fine_paid: boolean | null;
    }>(
      `SELECT
         mlh.loan_id,
         mlh.copy_id,
         mlh.shelf_location,
         mlh.book_id,
         mlh.book_title,
         mlh.isbn,
         mlh.member_id,
         mlh.member_name,
         mlh.issued_by_staff,
         TO_CHAR(mlh.loan_date, 'YYYY-MM-DD') AS loan_date,
         TO_CHAR(mlh.due_date, 'YYYY-MM-DD') AS due_date,
         TO_CHAR(mlh.return_date, 'YYYY-MM-DD') AS return_date,
         mlh.renewal_count,
         mlh.fine_amount,
         mlh.fine_paid
       FROM member_loan_history mlh
       WHERE mlh.loan_id = $1`,
      [loanId],
    );

    const r = rows[0];
    if (!r) {
      throw new NotFoundException(`Loan ${loanId} not found.`);
    }

    return {
      loanId: r.loan_id,
      copyId: r.copy_id,
      shelfLocation: r.shelf_location,
      bookId: r.book_id,
      bookTitle: r.book_title,
      isbn: r.isbn,
      memberId: r.member_id,
      memberName: r.member_name,
      issuedByStaff: r.issued_by_staff,
      loanDate: r.loan_date,
      dueDate: r.due_date,
      returnDate: r.return_date,
      renewalCount: r.renewal_count,
      fineAmount: Number(r.fine_amount),
      finePaid: r.fine_paid,
    };
  }
}
