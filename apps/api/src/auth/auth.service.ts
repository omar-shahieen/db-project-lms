import {
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { DatabaseService } from '../database/database.module';
import type {
  AuthUser,
  ChangePasswordDto,
  LoginDto,
  UserProfile,
} from '@library-lms/shared';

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
      is_active: boolean;
      display_name: string | null;
    }>(
      `SELECT
         ua.user_id,
         ua.email,
         ua.password_hash,
         ua.role,
         ua.member_id,
         ua.is_active,
         COALESCE(m.name, ua.name, ua.email) AS display_name
       FROM user_account ua
       LEFT JOIN member m ON m.member_id = ua.member_id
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

    const passwordMatches = await bcrypt.compare(
      dto.password,
      account.password_hash,
    );

    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const token = await this.jwtService.signAsync({
      sub: account.user_id,
      email: account.email,
      role: account.role,
    });

    return {
      token,
      user: {
        userId: account.user_id,
        email: account.email,
        role: account.role,
        memberId: account.member_id,
        displayName: account.display_name ?? account.email,
      },
    };
  }

  async getProfile(userId: number): Promise<UserProfile> {
    const { rows } = await this.db.query<{
      user_id: number;
      name: string;
      email: string;
      role: AuthUser['role'];
      job_title: string | null;
      created_at: Date;
    }>(
      `SELECT
         ua.user_id,
         COALESCE(m.name, ua.name, ua.email) AS name,
         ua.email,
         ua.role,
         ua.job_title,
         ua.created_at
       FROM user_account ua
       LEFT JOIN member m ON m.member_id = ua.member_id
       WHERE ua.user_id = $1`,
      [userId],
    );

    const row = rows[0];
    if (!row) {
      throw new UnauthorizedException('Account not found.');
    }

    return {
      userId: row.user_id,
      name: row.name,
      email: row.email,
      role: row.role,
      jobTitle: row.job_title,
      createdAt: row.created_at.toISOString(),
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
          SET password_hash = $1
        WHERE user_id = $2`,
      [nextHash, userId],
    );
  }
}
