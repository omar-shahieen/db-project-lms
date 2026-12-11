export const ACCOUNT_ROLES = ['member', 'staff', 'admin'] as const;
export type AccountRole = (typeof ACCOUNT_ROLES)[number];

export const COPY_STATUSES = ['available', 'loaned', 'reserved', 'lost'] as const;
export type CopyStatus = (typeof COPY_STATUSES)[number];

export const RESERVATION_STATUSES = [
  'queued',
  'ready',
  'fulfilled',
  'expired',
  'cancelled',
] as const;
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];

export const LIBRARY_NAME = 'Suez Canal University Library';
