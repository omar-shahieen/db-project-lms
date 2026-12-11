import { Badge, Button, Stack, Table, Text } from '@mantine/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ReservationRecord, ReservationStatus } from '@library-lms/shared';
import { Link } from 'react-router';
import { DataTable, PageHeader } from '../components/ui';
import { apiFetch } from '../lib/api';
import { notifyError, notifySuccess } from '../lib/notify';

const STATUS_COLORS: Partial<Record<ReservationStatus, string>> = {
  ready: 'brass',
  fulfilled: 'buckram',
};

export function MemberReservationsPage() {
  const queryClient = useQueryClient();

  const reservationsQuery = useQuery({
    queryKey: ['reservations', 'mine'],
    queryFn: () => apiFetch<ReservationRecord[]>('/api/reservations'),
  });

  const cancel = useMutation({
    mutationFn: (id: number) => apiFetch(`/api/reservations/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      notifySuccess('Hold cancelled');
      queryClient.invalidateQueries({ queryKey: ['reservations'] });
    },
    onError: notifyError,
  });

  return (
    <Stack>
      <PageHeader title="My Holds" />
      <DataTable columns={['Book', 'Status', 'Pickup by', 'Action']}>
        {(reservationsQuery.data ?? []).map((r) => (
          <Table.Tr key={r.reservationId}>
            <Table.Td>
              <Text component={Link} to={`/books/${r.bookId}`} size="sm" fw={600} c="inherit">
                {r.bookTitle}
              </Text>
            </Table.Td>
            <Table.Td>
              <Badge color={STATUS_COLORS[r.status] ?? 'royal'} variant="light">
                {r.status}
              </Badge>
            </Table.Td>
            <Table.Td>{r.expiresAt?.slice(0, 10) ?? '—'}</Table.Td>
            <Table.Td>
              {(r.status === 'queued' || r.status === 'ready') && (
                <Button
                  size="xs"
                  variant="light"
                  color="crimson"
                  loading={cancel.isPending}
                  onClick={() => cancel.mutate(r.reservationId)}
                >
                  Cancel
                </Button>
              )}
            </Table.Td>
          </Table.Tr>
        ))}
      </DataTable>
    </Stack>
  );
}
