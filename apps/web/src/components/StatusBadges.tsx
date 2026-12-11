import type { CopyStatus } from '@library-lms/shared';
import { Badge } from '@mantine/core';

const STATUS_CONFIG: Record<
  CopyStatus,
  { symbol: string; label: string; color: string; variant: 'light' | 'outline' }
> = {
  available: {
    symbol: '●',
    label: 'Available',
    color: 'buckram',
    variant: 'light',
  },
  loaned: {
    symbol: '↗',
    label: 'On Loan',
    color: 'royal',
    variant: 'light',
  },
  reserved: {
    symbol: '⚑',
    label: 'Held',
    color: 'brass',
    variant: 'light',
  },
  lost: {
    symbol: '✕',
    label: 'Lost',
    color: 'crimson',
    variant: 'light',
  },
};

export function CopyStatusBadge({ status }: { status: CopyStatus }) {
  const cfg = STATUS_CONFIG[status];
  return (
    <Badge variant={cfg.variant} color={cfg.color} radius="sm" size="sm">
      {cfg.symbol} {cfg.label}
    </Badge>
  );
}

export function SpineCallNumber({ location }: { location: string }) {
  return <span className="lms-spine-label">{location}</span>;
}
