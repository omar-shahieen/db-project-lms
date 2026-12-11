import type { AccountRole } from '@library-lms/shared';

export function homeForRole(role: AccountRole): string {
  if (role === 'admin') return '/admin/dashboard';
  if (role === 'staff') return '/staff/desk';
  return '/catalog';
}
