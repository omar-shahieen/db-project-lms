import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { Response } from 'express';
import {
  changePasswordSchema,
  loginSchema,
  type AuthUser,
  type ChangePasswordDto,
  type LoginDto,
  type UserProfile,
} from '@library-lms/shared';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { AuthService } from './auth.service';
import {
  AuthenticatedRequest,
  LMS_COOKIE_NAME,
} from './jwt-auth.guard';
import { Public } from './roles.decorator';

@Controller('auth')
export class AuthController {
  constructor(@Inject(AuthService) private readonly authService: AuthService) {}

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body(new ZodValidationPipe(loginSchema)) dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<{ user: AuthUser }> {
    const { token, user } = await this.authService.login(dto);
    res.cookie(LMS_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 60 * 60 * 1000,
      path: '/',
    });
    return { user };
  }

  // Public so a deactivated or expired session can still clear its cookie
  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@Res({ passthrough: true }) res: Response): { ok: true } {
    res.clearCookie(LMS_COOKIE_NAME, { path: '/' });
    return { ok: true };
  }

  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  async changePassword(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(changePasswordSchema)) dto: ChangePasswordDto,
  ): Promise<{ ok: true }> {
    await this.authService.changePassword(req.user.userId, dto);
    return { ok: true };
  }

  @Get('profile')
  profile(@Req() req: AuthenticatedRequest): Promise<UserProfile> {
    return this.authService.getProfile(req.user.userId);
  }

  @Get('me')
  me(@Req() req: AuthenticatedRequest): { user: AuthUser } {
    return { user: req.user };
  }
}
