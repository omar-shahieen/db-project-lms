import { SetMetadata } from '@nestjs/common';
import type { AccountRole } from '@library-lms/shared';

export const ROLES_KEY = 'roles';
export const PUBLIC_KEY = 'isPublic';
export const ALLOW_TEMP_PASSWORD_KEY = 'allowTempPassword';

export const Roles = (...roles: AccountRole[]) => SetMetadata(ROLES_KEY, roles);
export const Public = () => SetMetadata(PUBLIC_KEY, true);
export const AllowMustChangePassword = () =>
  SetMetadata(ALLOW_TEMP_PASSWORD_KEY, true);
