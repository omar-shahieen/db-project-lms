import type { CopyStatus } from '@library-lms/shared';
import { Badge } from '@mantine/core';

const STATUS_CONFIG: Record<
  CopyStatus,
  { symbol: string; label: string; color: string }
> = {
  available: { symbol: '●', label: 'Available', color: 'buckram' },
  loaned: { symbol: '↗', label: 'On Loan', color: 'dark' },
  reserved: { symbol: '⚑', label: 'Held', color: 'brass' },
  lost: { symbol: '✕', label: 'Lost', color: 'crimson' },
};

export function CopyStatusBadge({ status }: { status: CopyStatus }) {
  const cfg = STATUS_CONFIG[status];
  return (
    <Badge variant="outline" color={cfg.color} radius="xs" size="sm">
      {cfg.symbol} {cfg.label}
    </Badge>
  );
}

export function SpineCallNumber({ location }: { location: string }) {
  return <span className="lms-spine-label">{location}</span>;
}
