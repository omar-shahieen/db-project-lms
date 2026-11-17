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
      shelf_location: string;
      book_id: number;
      book_title: string;
      isbn: string;
      member_id: number;
      member_name: string;
      member_email: string;
      loan_date: string;
      due_date: string;
      days_late: number;
      projected_fine_egp: string;
    }>(
      `SELECT
         loan_id,
         copy_id,
         shelf_location,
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
      shelfLocation: r.shelf_location,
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

  async getAvailabilityReport() {
    const { rows } = await this.db.query<{
      book_id: number;
      isbn: string;
      title: string;
      category_name: string;
      authors: string;
      total_copies: string;
      available_copies: string;
    }>(
      `SELECT book_id, isbn, title, category_name, authors, total_copies, available_copies
         FROM available_books
        ORDER BY title ASC`,
    );

    return rows.map((r) => ({
      bookId: r.book_id,
      isbn: r.isbn,
      title: r.title,
      categoryName: r.category_name,
      authors: r.authors,
      totalCopies: Number(r.total_copies),
      availableCopies: Number(r.available_copies),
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
      }>(`
        SELECT
          (SELECT COUNT(*) FROM loan WHERE return_date IS NULL) AS active_loans,
          (SELECT COUNT(*) FROM overdue_loans) AS overdue_loans,
          (SELECT COALESCE(SUM(amount), 0.00) FROM fine WHERE paid = FALSE) AS unpaid_fines_egp,
          (SELECT COALESCE(SUM(amount), 0.00) FROM fine WHERE paid = TRUE) AS paid_fines_egp,
          (SELECT COUNT(*) FROM book WHERE deleted_at IS NULL) AS total_books,
          (SELECT COUNT(*) FROM copy WHERE deleted_at IS NULL AND status = 'available') AS available_copies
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
        email: string;
        unpaid_fine_count: string;
        total_unpaid_egp: string;
      }>(`
        SELECT
          m.member_id,
          m.name AS member_name,
          m.email,
          COUNT(f.fine_id) AS unpaid_fine_count,
          SUM(f.amount) AS total_unpaid_egp
        FROM member m
        JOIN loan l ON l.member_id = m.member_id
        JOIN fine f ON f.loan_id = l.loan_id
        WHERE f.paid = FALSE
        GROUP BY m.member_id, m.name, m.email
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
      must_change_password: boolean;
      failed_attempts: number;
      staff_id: number;
      staff_name: string;
      job_role: string;
    }>(`
      SELECT
        ua.user_id,
        ua.email,
        ua.role,
        ua.is_active,
        ua.must_change_password,
        ua.failed_attempts,
        s.staff_id,
        s.name AS staff_name,
        s.role AS job_role
      FROM user_account ua
      JOIN staff s ON s.staff_id = ua.staff_id
      ORDER BY ua.user_id ASC
    `);

    return rows.map((r) => ({
      userId: r.user_id,
      email: r.email,
      role: r.role,
      isActive: r.is_active,
      mustChangePassword: r.must_change_password,
      failedAttempts: r.failed_attempts,
      staffId: r.staff_id,
      staffName: r.staff_name,
      jobRole: r.job_role,
    }));
  }

  async createStaff(dto: CreateStaffDto) {
    const tempPassword = `Lib@${randomBytes(4).toString('hex')}`;
    const passwordHash = await bcrypt.hash(tempPassword, 10);

    const created = await this.db.withTransaction(async (client) => {
      const staffRes = await client.query<{ staff_id: number }>(
        `INSERT INTO staff (name, role, is_active) VALUES ($1, $2, TRUE) RETURNING staff_id`,
        [dto.name, dto.jobRole],
      );
      const staffId = staffRes.rows[0].staff_id;

      const accRes = await client.query<{ user_id: number }>(
        `INSERT INTO user_account (email, password_hash, role, staff_id, is_active, must_change_password)
         VALUES ($1, $2, $3, $4, TRUE, TRUE)
         RETURNING user_id`,
        [dto.email, passwordHash, dto.accountRole, staffId],
      );

      return {
        userId: accRes.rows[0].user_id,
        staffId,
        email: dto.email,
        role: dto.accountRole,
        staffName: dto.name,
        jobRole: dto.jobRole,
      };
    });

    return { account: created, temporaryPassword: tempPassword };
  }

  async updateAccount(userId: number, dto: UpdateAccountDto) {
    const { rows } = await this.db.query<{
      user_id: number;
      email: string;
      role: string;
      is_active: boolean;
      staff_id: number | null;
    }>(
      `UPDATE user_account
          SET role = COALESCE($1, role),
              is_active = COALESCE($2, is_active)
        WHERE user_id = $3
        RETURNING user_id, email, role, is_active, staff_id`,
      [dto.role ?? null, dto.isActive ?? null, userId],
    );

    if (!rows[0]) {
      throw new NotFoundException(`Account ${userId} not found.`);
    }

    if (rows[0].staff_id !== null && dto.isActive !== undefined) {
      await this.db.query(
        `UPDATE staff SET is_active = $1 WHERE staff_id = $2`,
        [dto.isActive, rows[0].staff_id],
      );
    }

    return {
      userId: rows[0].user_id,
      email: rows[0].email,
      role: rows[0].role,
      isActive: rows[0].is_active,
    };
  }
}
