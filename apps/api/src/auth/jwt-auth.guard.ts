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
import { PUBLIC_KEY } from './roles.decorator';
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
      payload = await this.jwtService.verifyAsync<JwtPayload>(token);
    } catch {
      throw new UnauthorizedException('Invalid or expired session.');
    }

    const { rows } = await this.db.query<{
      user_id: number;
      email: string;
      role: AuthUser['role'];
      member_id: number | null;
      is_active: boolean;
      display_name: string | null;
    }>(
      `SELECT
         ua.user_id,
         ua.email,
         ua.role,
         ua.member_id,
         ua.is_active,
         COALESCE(m.name, ua.name, ua.email) AS display_name
       FROM user_account ua
       LEFT JOIN member m ON m.member_id = ua.member_id
       WHERE ua.user_id = $1`,
      [payload.sub],
    );

    const account = rows[0];
    if (!account || !account.is_active) {
      throw new ForbiddenException('Your account has been deactivated.');
    }

    request.user = {
      userId: account.user_id,
      email: account.email,
      role: account.role,
      memberId: account.member_id,
      displayName: account.display_name ?? account.email,
    };

    return true;
  }
}
