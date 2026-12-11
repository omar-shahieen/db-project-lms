import {
  Badge,
  Button,
  Group,
  Paper,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ReservationRecord } from '@library-lms/shared';
import { XCircle } from 'lucide-react';
import { Link } from 'react-router';
import { BookCover } from '../components/BookCover';
import { ApiError, apiFetch } from '../lib/api';
import { usePolicy } from '../lib/policy';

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

  const policy = usePolicy();
  const items = reservationsQuery.data ?? [];

  return (
    <Stack gap="lg">
      <div>
        <Title order={2}>My Reservations & Holds</Title>
        <Text size="sm" c="dimmed">
          When a reserved copy is returned, it is held for {policy?.holdPickupDays ?? '…'} days for pickup at
          the circulation desk.
        </Text>
      </div>

      <Paper className="lms-card" p={{ base: 'sm', sm: 'lg' }}>
        <Group justify="space-between" mb="md">
          <Title order={4}>Hold Queue</Title>
          <Badge variant="light" color="buckram">
            {items.length} Reservations
          </Badge>
        </Group>

        <Table.ScrollContainer minWidth={600}>
          <Table striped highlightOnHover verticalSpacing="sm">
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
            {items.map((r) => (
              <Table.Tr key={r.reservationId}>
                <Table.Td>
                  <Group gap="sm" wrap="nowrap">
                    <BookCover
                      isbn={r.isbn}
                      title={r.bookTitle}
                      size="xs"
                    />
                    <Text
                      component={Link}
                      to={`/books/${r.bookId}`}
                      fw={600}
                      size="sm"
                      style={{
                        color: 'var(--lms-ink)',
                        textDecoration: 'none',
                      }}
                    >
                      {r.bookTitle}
                    </Text>
                  </Group>
                </Table.Td>
                <Table.Td ff="monospace" fz="xs">
                  {r.isbn}
                </Table.Td>
                <Table.Td>
                  <Badge
                    color={
                      r.status === 'ready'
                        ? 'brass'
                        : r.status === 'fulfilled'
                          ? 'buckram'
                          : 'royal'
                    }
                    variant="light"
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
                      variant="light"
                      color="crimson"
                      leftSection={<XCircle size={13} />}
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
        </Table.ScrollContainer>
      </Paper>
    </Stack>
  );
}
