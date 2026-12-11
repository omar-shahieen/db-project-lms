import type { AccountRole, CopyStatus, ReservationStatus } from './enums';

export interface AuthUser {
  userId: number;
  email: string;
  role: AccountRole;
  memberId: number | null;
  displayName: string;
}

export interface UserProfile {
  userId: number;
  name: string;
  email: string;
  role: AccountRole;
  jobTitle: string | null;
  createdAt: string;
}

export interface BookSummary {
  bookId: number;
  isbn: string;
  title: string;
  publicationYear: number | null;
  categoryId: number;
  categoryName: string;
  publisherId: number;
  publisherName: string;
  authors: string;
  totalCopies: number;
  availableCopies: number;
  description: string | null;
  pageCount: number | null;
  language: string | null;
  edition: string | null;
  rating: number | null;
}

export interface FeaturedBook {
  bookId: number;
  isbn: string;
  title: string;
}

export interface LibraryPolicy {
  loanPeriodDays: number;
  renewalPeriodDays: number;
  maxActiveLoans: number;
  maxRenewals: number;
  finePerDayEgp: number;
  fineCapEgp: number;
  holdPickupDays: number;
  membershipTermMonths: number;
}

export interface LibraryInfo {
  name: string;
}

export interface BookCopy {
  copyId: number;
  bookId: number;
  status: CopyStatus;
}

export interface BookDetail extends BookSummary {
  copies: BookCopy[];
  authorIds: number[];
}

export interface MemberRecord {
  memberId: number;
  name: string;
  email: string | null;
  phone: string | null;
  joinDate: string;
  membershipExpiry: string;
  activeLoanCount: number;
  unpaidFineTotal: number;
}

export interface LoanRecord {
  loanId: number;
  copyId: number;
  bookId: number;
  bookTitle: string;
  isbn: string;
  memberId: number;
  memberName: string;
  issuedByStaff: string;
  loanDate: string;
  dueDate: string;
  returnDate: string | null;
  renewalCount: number;
  fineAmount: number;
  finePaid: boolean | null;
}

export interface FineRecord {
  fineId: number;
  loanId: number;
  memberId: number;
  memberName: string;
  memberEmail: string | null;
  bookTitle: string;
  dueDate: string;
  returnDate: string | null;
  amount: number;
  paid: boolean;
}

export interface ReservationRecord {
  reservationId: number;
  bookId: number;
  bookTitle: string;
  isbn: string;
  memberId: number;
  memberName: string;
  reservationDate: string;
  readyAt: string | null;
  expiresAt: string | null;
  status: ReservationStatus;
}
