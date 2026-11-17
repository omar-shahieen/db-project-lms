import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { DatabaseService } from '../database/database.module';
import type { AuthUser, ChangePasswordDto, LoginDto } from '@library-lms/shared';

const MAX_FAILED_ATTEMPTS = 5;

@Injectable()
export class AuthService {
  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(JwtService) private readonly jwtService: JwtService,
  ) {}

  async login(dto: LoginDto): Promise<{ token: string; user: AuthUser }> {
    const { rows } = await this.db.query<{
      user_id: number;
      email: string;
      password_hash: string;
      role: AuthUser['role'];
      member_id: number | null;
      staff_id: number | null;
      is_active: boolean;
      must_change_password: boolean;
      failed_attempts: number;
      display_name: string | null;
    }>(
      `SELECT
         ua.user_id,
         ua.email,
         ua.password_hash,
         ua.role,
         ua.member_id,
         ua.staff_id,
         ua.is_active,
         ua.must_change_password,
         ua.failed_attempts,
         COALESCE(m.name, s.name, ua.email) AS display_name
       FROM user_account ua
       LEFT JOIN member m ON m.member_id = ua.member_id
       LEFT JOIN staff s ON s.staff_id = ua.staff_id
       WHERE LOWER(ua.email) = LOWER($1)`,
      [dto.email],
    );

    const account = rows[0];
    if (!account) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    if (!account.is_active) {
      throw new ForbiddenException('This account is deactivated.');
    }

    if (account.failed_attempts >= MAX_FAILED_ATTEMPTS) {
      throw new HttpException(
        'Account locked after 5 failed login attempts. Contact a librarian.',
        HttpStatus.LOCKED,
      );
    }

    const passwordMatches = await bcrypt.compare(
      dto.password,
      account.password_hash,
    );

    if (!passwordMatches) {
      const updated = await this.db.query<{ failed_attempts: number }>(
        `UPDATE user_account
            SET failed_attempts = failed_attempts + 1
          WHERE user_id = $1
          RETURNING failed_attempts`,
        [account.user_id],
      );

      if (updated.rows[0].failed_attempts >= MAX_FAILED_ATTEMPTS) {
        throw new HttpException(
          'Account locked after 5 failed login attempts. Contact a librarian.',
          HttpStatus.LOCKED,
        );
      }

      throw new UnauthorizedException('Invalid email or password.');
    }

    if (account.failed_attempts > 0) {
      await this.db.query(
        `UPDATE user_account SET failed_attempts = 0 WHERE user_id = $1`,
        [account.user_id],
      );
    }

    const token = await this.jwtService.signAsync(
      {
        sub: account.user_id,
        email: account.email,
        role: account.role,
      },
      {
        secret: process.env.JWT_SECRET ?? 'lms-super-secret-jwt-key-2026',
        expiresIn: '1h',
      },
    );

    return {
      token,
      user: {
        userId: account.user_id,
        email: account.email,
        role: account.role,
        memberId: account.member_id,
        staffId: account.staff_id,
        mustChangePassword: account.must_change_password,
        displayName: account.display_name ?? account.email,
      },
    };
  }

  async changePassword(userId: number, dto: ChangePasswordDto): Promise<void> {
    const { rows } = await this.db.query<{ password_hash: string }>(
      `SELECT password_hash FROM user_account WHERE user_id = $1`,
      [userId],
    );

    const account = rows[0];
    if (!account) {
      throw new UnauthorizedException('Account not found.');
    }

    const matches = await bcrypt.compare(
      dto.currentPassword,
      account.password_hash,
    );
    if (!matches) {
      throw new UnauthorizedException('Current password is incorrect.');
    }

    const nextHash = await bcrypt.hash(dto.newPassword, 10);
    await this.db.query(
      `UPDATE user_account
          SET password_hash = $1,
              must_change_password = FALSE
        WHERE user_id = $2`,
      [nextHash, userId],
    );
  }
}
