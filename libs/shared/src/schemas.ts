import { z } from 'zod';
import { ACCOUNT_ROLES, COPY_STATUSES } from './enums';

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
    .min(8, 'New password must be at least 8 characters')
    .max(100),
});
export type ChangePasswordDto = z.infer<typeof changePasswordSchema>;

// Catalog
export const createBookSchema = z.object({
  isbn: z.string().min(10).max(20),
  title: z.string().min(1).max(255),
  publicationYear: z.number().int().min(1450).max(2100).optional().nullable(),
  categoryId: z.number().int().positive(),
  publisherId: z.number().int().positive(),
  authorIds: z.array(z.number().int().positive()).min(1, 'Select at least one author'),
  initialCopies: z
    .array(
      z.object({
        shelfLocation: z.string().min(1).max(50),
      }),
    )
    .optional(),
});
export type CreateBookDto = z.infer<typeof createBookSchema>;

export const updateBookSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  publicationYear: z.number().int().min(1450).max(2100).optional().nullable(),
  categoryId: z.number().int().positive().optional(),
  publisherId: z.number().int().positive().optional(),
  authorIds: z.array(z.number().int().positive()).min(1).optional(),
});
export type UpdateBookDto = z.infer<typeof updateBookSchema>;

export const createCopySchema = z.object({
  shelfLocation: z.string().min(1).max(50),
});
export type CreateCopyDto = z.infer<typeof createCopySchema>;

export const updateCopySchema = z.object({
  shelfLocation: z.string().min(1).max(50).optional(),
  status: z.enum(COPY_STATUSES).optional(),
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
