import type { CopyStatus } from '@library-lms/shared';
import { Badge } from '@mantine/core';

const STATUS: Record<CopyStatus, { label: string; color: string }> = {
  available: { label: '● Available', color: 'buckram' },
  loaned: { label: '↗ On Loan', color: 'royal' },
  reserved: { label: '⚑ Held', color: 'brass' },
  lost: { label: '✕ Lost', color: 'crimson' },
};

export function CopyStatusBadge({ status }: { status: CopyStatus }) {
  return (
    <Badge variant="light" color={STATUS[status].color}>
      {STATUS[status].label}
    </Badge>
  );
}
