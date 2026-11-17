import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { DatabaseService } from '../database/database.module';
import { ALLOW_TEMP_PASSWORD_KEY, PUBLIC_KEY } from './roles.decorator';
import type { AuthUser } from '@library-lms/shared';

export const LMS_COOKIE_NAME = 'lms_token';

interface JwtPayload {
  sub: number;
  email: string;
  role: AuthUser['role'];
}

export interface AuthenticatedRequest extends Request {
  user: AuthUser;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(JwtService) private readonly jwtService: JwtService,
    @Inject(DatabaseService) private readonly db: DatabaseService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = request.cookies?.[LMS_COOKIE_NAME] as string | undefined;

    if (!token) {
      throw new UnauthorizedException('Authentication required.');
    }

    let payload: JwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
        secret: process.env.JWT_SECRET ?? 'lms-super-secret-jwt-key-2026',
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired session.');
    }

    const { rows } = await this.db.query<{
      user_id: number;
      email: string;
      role: AuthUser['role'];
      member_id: number | null;
      staff_id: number | null;
      is_active: boolean;
      must_change_password: boolean;
      display_name: string | null;
    }>(
      `SELECT
         ua.user_id,
         ua.email,
         ua.role,
         ua.member_id,
         ua.staff_id,
         ua.is_active,
         ua.must_change_password,
         COALESCE(m.name, s.name, ua.email) AS display_name
       FROM user_account ua
       LEFT JOIN member m ON m.member_id = ua.member_id
       LEFT JOIN staff s ON s.staff_id = ua.staff_id
       WHERE ua.user_id = $1`,
      [payload.sub],
    );

    const account = rows[0];
    if (!account || !account.is_active) {
      throw new ForbiddenException('Your account has been deactivated.');
    }

    const allowTemp = this.reflector.getAllAndOverride<boolean>(
      ALLOW_TEMP_PASSWORD_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (account.must_change_password && !allowTemp) {
      throw new ForbiddenException(
        'Password change required before accessing this resource.',
      );
    }

    request.user = {
      userId: account.user_id,
      email: account.email,
      role: account.role,
      memberId: account.member_id,
      staffId: account.staff_id,
      mustChangePassword: account.must_change_password,
      displayName: account.display_name ?? account.email,
    };

    return true;
  }
}
