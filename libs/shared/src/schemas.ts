import { z } from 'zod';
import { ACCOUNT_ROLES, COPY_STATUSES } from './enums';

/** Input limits, shared so form controls and validation cannot drift apart. */
export const LIMITS = {
  passwordMinLength: 8,
  publicationYearMin: 1450,
  publicationYearMax: 2100,
  initialCopiesMax: 50,
} as const;

const publicationYear = z
  .number()
  .int()
  .min(LIMITS.publicationYearMin)
  .max(LIMITS.publicationYearMax)
  .optional()
  .nullable();

// Auth
export const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});
export type LoginDto = z.infer<typeof loginSchema>;

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z
    .string()
    .min(
      LIMITS.passwordMinLength,
      `New password must be at least ${LIMITS.passwordMinLength} characters`,
    )
    .max(100),
});
export type ChangePasswordDto = z.infer<typeof changePasswordSchema>;

// Catalog
export const createBookSchema = z.object({
  isbn: z.string().min(10).max(20),
  title: z.string().min(1).max(255),
  publicationYear,
  categoryId: z.number().int().positive(),
  publisherId: z.number().int().positive(),
  authorIds: z.array(z.number().int().positive()).min(1, 'Select at least one author'),
  initialCopyCount: z.number().int().min(0).max(LIMITS.initialCopiesMax).optional(),
});
export type CreateBookDto = z.infer<typeof createBookSchema>;

export const updateBookSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  publicationYear,
  categoryId: z.number().int().positive().optional(),
  publisherId: z.number().int().positive().optional(),
  authorIds: z.array(z.number().int().positive()).min(1).optional(),
});
export type UpdateBookDto = z.infer<typeof updateBookSchema>;

export const updateCopySchema = z.object({
  status: z.enum(COPY_STATUSES),
});
export type UpdateCopyDto = z.infer<typeof updateCopySchema>;

// Members
export const createMemberSchema = z.object({
  name: z.string().min(2).max(150),
  email: z.string().email().max(255),
  phone: z.string().max(30).optional().nullable(),
  membershipExpiry: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
});
export type CreateMemberDto = z.infer<typeof createMemberSchema>;

export const updateMemberSchema = z.object({
  name: z.string().min(2).max(150).optional(),
  phone: z.string().max(30).optional().nullable(),
  membershipExpiry: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format')
    .optional(),
});
export type UpdateMemberDto = z.infer<typeof updateMemberSchema>;

// Loans
export const issueLoanSchema = z.object({
  memberId: z.number().int().positive(),
  copyId: z.number().int().positive(),
});
export type IssueLoanDto = z.infer<typeof issueLoanSchema>;

// Fines
export const waiveFineSchema = z.object({
  amount: z.number().min(0).max(100).optional(),
  paid: z.boolean().optional(),
});
export type WaiveFineDto = z.infer<typeof waiveFineSchema>;

// Reservations
export const createReservationSchema = z.object({
  bookId: z.number().int().positive(),
  memberId: z.number().int().positive().optional(),
});
export type CreateReservationDto = z.infer<typeof createReservationSchema>;

// Admin
export const createStaffSchema = z.object({
  name: z.string().min(2).max(150),
  email: z.string().email().max(255),
  jobRole: z.string().min(2).max(50),
  accountRole: z.enum(['staff', 'admin']),
});
export type CreateStaffDto = z.infer<typeof createStaffSchema>;

export const updateAccountSchema = z.object({
  role: z.enum(ACCOUNT_ROLES).optional(),
  isActive: z.boolean().optional(),
});
export type UpdateAccountDto = z.infer<typeof updateAccountSchema>;
