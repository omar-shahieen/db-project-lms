import {
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'node:crypto';
import { DatabaseService } from '../database/database.module';
import type {
  AuthUser,
  CreateMemberDto,
  MemberRecord,
  UpdateMemberDto,
} from '@library-lms/shared';

function generateTempPassword(): string {
  return `Lib@${randomBytes(4).toString('hex')}`;
}

@Injectable()
export class MembersService {
  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {}

  async listMembers(q?: string): Promise<MemberRecord[]> {
    const params: unknown[] = [];
    let filter = '';
    if (q && q.trim().length > 0) {
      params.push(`%${q.trim()}%`);
      filter = `AND (m.name ILIKE $1 OR m.email ILIKE $1 OR m.phone ILIKE $1)`;
    }

    const { rows } = await this.db.query<{
      member_id: number;
      name: string;
      email: string;
      phone: string | null;
      join_date: string;
      membership_expiry: string;
      active_loan_count: string;
      unpaid_fine_total: string;
    }>(
      `SELECT
         m.member_id,
         m.name,
         m.email,
         m.phone,
         TO_CHAR(m.join_date, 'YYYY-MM-DD') AS join_date,
         TO_CHAR(m.membership_expiry, 'YYYY-MM-DD') AS membership_expiry,
         COUNT(DISTINCT l.loan_id) FILTER (WHERE l.return_date IS NULL) AS active_loan_count,
         COALESCE(SUM(f.amount) FILTER (WHERE f.paid = FALSE), 0.00) AS unpaid_fine_total
       FROM member m
       LEFT JOIN loan l ON l.member_id = m.member_id
       LEFT JOIN fine f ON f.loan_id = l.loan_id
       WHERE m.deleted_at IS NULL
         ${filter}
       GROUP BY m.member_id
       ORDER BY m.member_id ASC`,
      params,
    );

    return rows.map((r) => ({
      memberId: r.member_id,
      name: r.name,
      email: r.email,
      phone: r.phone,
      joinDate: r.join_date,
      membershipExpiry: r.membership_expiry,
      activeLoanCount: Number(r.active_loan_count),
      unpaidFineTotal: Number(r.unpaid_fine_total),
    }));
  }

  async getMemberById(
    memberId: number,
    requester: AuthUser,
  ): Promise<MemberRecord> {
    if (requester.role === 'member' && requester.memberId !== memberId) {
      throw new ForbiddenException('You can only view your own profile.');
    }

    const { rows } = await this.db.query<{
      member_id: number;
      name: string;
      email: string;
      phone: string | null;
      join_date: string;
      membership_expiry: string;
      active_loan_count: string;
      unpaid_fine_total: string;
    }>(
      `SELECT
         m.member_id,
         m.name,
         m.email,
         m.phone,
         TO_CHAR(m.join_date, 'YYYY-MM-DD') AS join_date,
         TO_CHAR(m.membership_expiry, 'YYYY-MM-DD') AS membership_expiry,
         COUNT(DISTINCT l.loan_id) FILTER (WHERE l.return_date IS NULL) AS active_loan_count,
         COALESCE(SUM(f.amount) FILTER (WHERE f.paid = FALSE), 0.00) AS unpaid_fine_total
       FROM member m
       LEFT JOIN loan l ON l.member_id = m.member_id
       LEFT JOIN fine f ON f.loan_id = l.loan_id
       WHERE m.member_id = $1 AND m.deleted_at IS NULL
       GROUP BY m.member_id`,
      [memberId],
    );

    const r = rows[0];
    if (!r) {
      throw new NotFoundException(`Member ${memberId} not found.`);
    }

    return {
      memberId: r.member_id,
      name: r.name,
      email: r.email,
      phone: r.phone,
      joinDate: r.join_date,
      membershipExpiry: r.membership_expiry,
      activeLoanCount: Number(r.active_loan_count),
      unpaidFineTotal: Number(r.unpaid_fine_total),
    };
  }

  async createMember(
    dto: CreateMemberDto,
  ): Promise<{ member: MemberRecord; temporaryPassword: string }> {
    const tempPassword = generateTempPassword();
    const passwordHash = await bcrypt.hash(tempPassword, 10);

    const created = await this.db.withTransaction(async (client) => {
      const memRes = await client.query<{
        member_id: number;
        name: string;
        email: string;
        phone: string | null;
        join_date: string;
        membership_expiry: string;
      }>(
        `INSERT INTO member (name, email, phone, membership_expiry)
         VALUES ($1, $2, $3, $4)
         RETURNING
           member_id,
           name,
           email,
           phone,
           TO_CHAR(join_date, 'YYYY-MM-DD') AS join_date,
           TO_CHAR(membership_expiry, 'YYYY-MM-DD') AS membership_expiry`,
        [dto.name, dto.email, dto.phone ?? null, dto.membershipExpiry],
      );

      const m = memRes.rows[0];

      await client.query(
        `INSERT INTO user_account (email, password_hash, role, member_id, is_active, must_change_password)
         VALUES ($1, $2, 'member', $3, TRUE, TRUE)`,
        [dto.email, passwordHash, m.member_id],
      );

      return {
        memberId: m.member_id,
        name: m.name,
        email: m.email,
        phone: m.phone,
        joinDate: m.join_date,
        membershipExpiry: m.membership_expiry,
        activeLoanCount: 0,
        unpaidFineTotal: 0,
      };
    });

    return { member: created, temporaryPassword: tempPassword };
  }

  async updateMember(
    memberId: number,
    dto: UpdateMemberDto,
  ): Promise<MemberRecord> {
    const res = await this.db.query(
      `UPDATE member
          SET name = COALESCE($1, name),
              phone = COALESCE($2, phone),
              membership_expiry = COALESCE($3::DATE, membership_expiry)
        WHERE member_id = $4 AND deleted_at IS NULL`,
      [
        dto.name ?? null,
        dto.phone === undefined ? null : dto.phone,
        dto.membershipExpiry ?? null,
        memberId,
      ],
    );

    if (res.rowCount === 0) {
      throw new NotFoundException(`Member ${memberId} not found.`);
    }

    return this.getMemberById(memberId, {
      userId: 0,
      email: '',
      role: 'admin',
      memberId: null,
      staffId: null,
      mustChangePassword: false,
      displayName: '',
    });
  }

  async softDeleteMember(memberId: number): Promise<void> {
    await this.db.withTransaction(async (client) => {
      const res = await client.query(
        `UPDATE member SET deleted_at = NOW() WHERE member_id = $1 AND deleted_at IS NULL`,
        [memberId],
      );
      if (res.rowCount === 0) {
        throw new NotFoundException(`Member ${memberId} not found.`);
      }
      await client.query(
        `UPDATE user_account SET is_active = FALSE WHERE member_id = $1`,
        [memberId],
      );
    });
  }

  async resetPassword(memberId: number): Promise<{ temporaryPassword: string }> {
    const tempPassword = generateTempPassword();
    const passwordHash = await bcrypt.hash(tempPassword, 10);

    const res = await this.db.query(
      `UPDATE user_account
          SET password_hash = $1,
              must_change_password = TRUE,
              failed_attempts = 0
        WHERE member_id = $2`,
      [passwordHash, memberId],
    );

    if (res.rowCount === 0) {
      throw new NotFoundException(`Account for member ${memberId} not found.`);
    }

    return { temporaryPassword: tempPassword };
  }
}
