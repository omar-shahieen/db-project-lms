import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'node:crypto';
import { DatabaseService } from '../database/database.module';
import type { CreateStaffDto, UpdateAccountDto } from '@library-lms/shared';

@Injectable()
export class ReportsAdminService {
  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {}

  async getOverdueReport() {
    const { rows } = await this.db.query<{
      loan_id: number;
      copy_id: number;
      book_id: number;
      book_title: string;
      isbn: string;
      member_id: number;
      member_name: string;
      member_email: string | null;
      loan_date: string;
      due_date: string;
      days_late: number;
      projected_fine_egp: string;
    }>(
      `SELECT
         loan_id,
         copy_id,
         book_id,
         book_title,
         isbn,
         member_id,
         member_name,
         member_email,
         TO_CHAR(loan_date, 'YYYY-MM-DD') AS loan_date,
         TO_CHAR(due_date, 'YYYY-MM-DD') AS due_date,
         days_late,
         projected_fine_egp
       FROM overdue_loans
       ORDER BY days_late DESC, loan_id ASC`,
    );

    return rows.map((r) => ({
      loanId: r.loan_id,
      copyId: r.copy_id,
      bookId: r.book_id,
      bookTitle: r.book_title,
      isbn: r.isbn,
      memberId: r.member_id,
      memberName: r.member_name,
      memberEmail: r.member_email,
      loanDate: r.loan_date,
      dueDate: r.due_date,
      daysLate: r.days_late,
      projectedFineEgp: Number(r.projected_fine_egp),
    }));
  }

  async getDashboard() {
    const [
      summaryRes,
      topBooksRes,
      monthlyCategoryRes,
      unpaidFinesByMemberRes,
    ] = await Promise.all([
      this.db.query<{
        active_loans: string;
        overdue_loans: string;
        unpaid_fines_egp: string;
        paid_fines_egp: string;
        total_books: string;
        available_copies: string;
        total_copies: string;
        reserved_copies: string;
        lost_copies: string;
      }>(`
        SELECT
          (SELECT COUNT(*) FROM loan WHERE return_date IS NULL) AS active_loans,
          (SELECT COUNT(*) FROM overdue_loans) AS overdue_loans,
          (SELECT COALESCE(SUM(amount), 0.00) FROM fine WHERE paid = FALSE) AS unpaid_fines_egp,
          (SELECT COALESCE(SUM(amount), 0.00) FROM fine WHERE paid = TRUE) AS paid_fines_egp,
          (SELECT COUNT(*) FROM book WHERE deleted_at IS NULL) AS total_books,
          (SELECT COUNT(*) FROM copy WHERE deleted_at IS NULL AND status = 'available') AS available_copies,
          (SELECT COUNT(*) FROM copy WHERE deleted_at IS NULL) AS total_copies,
          (SELECT COUNT(*) FROM copy WHERE deleted_at IS NULL AND status = 'reserved') AS reserved_copies,
          (SELECT COUNT(*) FROM copy WHERE deleted_at IS NULL AND status = 'lost') AS lost_copies
      `),
      this.db.query<{
        book_id: number;
        isbn: string;
        title: string;
        borrow_count: string;
      }>(`
        SELECT b.book_id, b.isbn, b.title, COUNT(l.loan_id) AS borrow_count
        FROM book b
        JOIN copy cp ON cp.book_id = b.book_id
        JOIN loan l ON l.copy_id = cp.copy_id
        WHERE b.deleted_at IS NULL
        GROUP BY b.book_id, b.isbn, b.title
        ORDER BY borrow_count DESC, b.title ASC
        LIMIT 10
      `),
      this.db.query<{
        month: string;
        category_name: string;
        total_loans: string;
      }>(`
        SELECT
          TO_CHAR(DATE_TRUNC('month', l.loan_date), 'YYYY-MM') AS month,
          c.name AS category_name,
          COUNT(l.loan_id) AS total_loans
        FROM loan l
        JOIN copy cp ON cp.copy_id = l.copy_id
        JOIN book b ON b.book_id = cp.book_id
        JOIN category c ON c.category_id = b.category_id
        GROUP BY DATE_TRUNC('month', l.loan_date), c.name
        ORDER BY month DESC, total_loans DESC
      `),
      this.db.query<{
        member_id: number;
        member_name: string;
        email: string | null;
        unpaid_fine_count: string;
        total_unpaid_egp: string;
      }>(`
        SELECT
          m.member_id,
          m.name AS member_name,
          ua.email,
          COUNT(f.fine_id) AS unpaid_fine_count,
          SUM(f.amount) AS total_unpaid_egp
        FROM member m
        JOIN loan l ON l.member_id = m.member_id
        JOIN fine f ON f.loan_id = l.loan_id
        LEFT JOIN user_account ua ON ua.member_id = m.member_id
        WHERE f.paid = FALSE
        GROUP BY m.member_id, m.name, ua.email
        ORDER BY total_unpaid_egp DESC
      `),
    ]);

    const s = summaryRes.rows[0];
    return {
      summary: {
        activeLoans: Number(s.active_loans),
        overdueLoans: Number(s.overdue_loans),
        unpaidFinesEgp: Number(s.unpaid_fines_egp),
        paidFinesEgp: Number(s.paid_fines_egp),
        totalBooks: Number(s.total_books),
        availableCopies: Number(s.available_copies),
        totalCopies: Number(s.total_copies),
        reservedCopies: Number(s.reserved_copies),
        lostCopies: Number(s.lost_copies),
      },
      topBooks: topBooksRes.rows.map((r) => ({
        bookId: r.book_id,
        isbn: r.isbn,
        title: r.title,
        borrowCount: Number(r.borrow_count),
      })),
      monthlyCategories: monthlyCategoryRes.rows.map((r) => ({
        month: r.month,
        categoryName: r.category_name,
        totalLoans: Number(r.total_loans),
      })),
      unpaidFinesByMember: unpaidFinesByMemberRes.rows.map((r) => ({
        memberId: r.member_id,
        memberName: r.member_name,
        email: r.email,
        unpaidFineCount: Number(r.unpaid_fine_count),
        totalUnpaidEgp: Number(r.total_unpaid_egp),
      })),
    };
  }

  async listStaffAccounts() {
    const { rows } = await this.db.query<{
      user_id: number;
      email: string;
      role: 'staff' | 'admin';
      is_active: boolean;
      name: string;
      job_title: string;
    }>(`
      SELECT user_id, email, role, is_active, name, job_title
      FROM user_account
      WHERE role IN ('staff', 'admin')
      ORDER BY user_id ASC
    `);

    return rows.map((r) => ({
      userId: r.user_id,
      email: r.email,
      role: r.role,
      isActive: r.is_active,
      staffName: r.name,
      jobRole: r.job_title,
    }));
  }

  async createStaff(dto: CreateStaffDto) {
    const tempPassword = `Lib@${randomBytes(4).toString('hex')}`;
    const passwordHash = await bcrypt.hash(tempPassword, 10);

    const { rows } = await this.db.query<{ user_id: number }>(
      `INSERT INTO user_account (email, password_hash, role, name, job_title, is_active)
       VALUES ($1, $2, $3, $4, $5, TRUE)
       RETURNING user_id`,
      [dto.email, passwordHash, dto.accountRole, dto.name, dto.jobRole],
    );

    const created = {
      userId: rows[0].user_id,
      email: dto.email,
      role: dto.accountRole,
      staffName: dto.name,
      jobRole: dto.jobRole,
    };

    return { account: created, temporaryPassword: tempPassword };
  }

  async updateAccount(userId: number, dto: UpdateAccountDto) {
    const { rows } = await this.db.query<{
      user_id: number;
      email: string;
      role: string;
      is_active: boolean;
    }>(
      `UPDATE user_account
          SET role = COALESCE($1, role),
              is_active = COALESCE($2, is_active)
        WHERE user_id = $3
        RETURNING user_id, email, role, is_active`,
      [dto.role ?? null, dto.isActive ?? null, userId],
    );

    if (!rows[0]) {
      throw new NotFoundException(`Account ${userId} not found.`);
    }

    return {
      userId: rows[0].user_id,
      email: rows[0].email,
      role: rows[0].role,
      isActive: rows[0].is_active,
    };
  }
}
