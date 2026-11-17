import {
  Badge,
  Button,
  Paper,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ReservationRecord } from '@library-lms/shared';
import { apiFetch, ApiError } from '../lib/api';

export function MemberReservationsPage() {
  const queryClient = useQueryClient();

  const reservationsQuery = useQuery({
    queryKey: ['reservations', 'mine'],
    queryFn: () => apiFetch<ReservationRecord[]>('/api/reservations'),
  });

  const cancelMutation = useMutation({
    mutationFn: (id: number) =>
      apiFetch(`/api/reservations/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      notifications.show({
        title: 'Hold cancelled',
        message: 'Your reservation has been removed.',
        color: 'buckram',
      });
      queryClient.invalidateQueries({ queryKey: ['reservations'] });
    },
    onError: (err) => {
      notifications.show({
        title: 'Cannot cancel hold',
        message: err instanceof ApiError ? err.message : 'Request failed',
        color: 'crimson',
      });
    },
  });

  return (
    <Stack gap="md">
      <div>
        <Title order={2}>My Reservations & Holds</Title>
        <Text size="sm" c="dimmed">
          When a reserved copy is returned, it is held for 3 days for pickup at
          the circulation desk.
        </Text>
      </div>

      <Paper className="lms-card" p="md" radius="xs">
        <Table striped>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Book</Table.Th>
              <Table.Th>ISBN</Table.Th>
              <Table.Th>Status</Table.Th>
              <Table.Th>Pickup Expires</Table.Th>
              <Table.Th>Action</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {(reservationsQuery.data ?? []).map((r) => (
              <Table.Tr key={r.reservationId}>
                <Table.Td fw={600}>{r.bookTitle}</Table.Td>
                <Table.Td ff="monospace">{r.isbn}</Table.Td>
                <Table.Td>
                  <Badge
                    color={
                      r.status === 'ready'
                        ? 'brass'
                        : r.status === 'fulfilled'
                          ? 'buckram'
                          : 'dark'
                    }
                    variant="outline"
                    radius="xs"
                  >
                    {r.status.toUpperCase()}
                  </Badge>
                </Table.Td>
                <Table.Td ff="monospace">
                  {r.expiresAt ? r.expiresAt.slice(0, 10) : '—'}
                </Table.Td>
                <Table.Td>
                  {(r.status === 'queued' || r.status === 'ready') && (
                    <Button
                      size="xs"
                      variant="outline"
                      color="crimson"
                      loading={cancelMutation.isPending}
                      onClick={() => cancelMutation.mutate(r.reservationId)}
                    >
                      Cancel
                    </Button>
                  )}
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Paper>
    </Stack>
  );
}
