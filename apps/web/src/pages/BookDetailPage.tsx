import {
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
import type { BookDetail } from '@library-lms/shared';
import { Link, useParams } from 'react-router';
import { apiFetch, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth-context';
import { CopyStatusBadge, SpineCallNumber } from '../components/StatusBadges';

export function BookDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const bookQuery = useQuery({
    queryKey: ['books', id],
    queryFn: () => apiFetch<BookDetail>(`/api/books/${id}`),
  });

  const reserveMutation = useMutation({
    mutationFn: (bookId: number) =>
      apiFetch('/api/reservations', {
        method: 'POST',
        body: JSON.stringify({ bookId }),
      }),
    onSuccess: () => {
      notifications.show({
        title: 'Reservation placed',
        message: 'You are in the queue for the next returned copy.',
        color: 'buckram',
      });
      queryClient.invalidateQueries({ queryKey: ['reservations'] });
    },
    onError: (err) => {
      notifications.show({
        title: 'Reservation failed',
        message: err instanceof ApiError ? err.message : 'Request failed',
        color: 'crimson',
      });
    },
  });

  const book = bookQuery.data;
  if (!book) {
    return <Text>Loading catalog record...</Text>;
  }

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <div>
          <Button
            component={Link}
            to={user?.role === 'member' ? '/catalog' : '/staff/catalog'}
            variant="subtle"
            color="dark"
            size="xs"
            mb="xs"
          >
            ← Back to Catalog
          </Button>
          <Title order={2}>{book.title}</Title>
          <Text size="sm" c="dimmed">
            {book.authors} · {book.publisherName} ({book.publicationYear ?? 'N/A'})
          </Text>
        </div>

        {user?.role === 'member' && book.availableCopies === 0 && (
          <Button
            color="brass"
            loading={reserveMutation.isPending}
            onClick={() => reserveMutation.mutate(book.bookId)}
          >
            Reserve title
          </Button>
        )}
      </Group>

      <Paper className="lms-card" p="md" radius="xs">
        <Group gap="xl">
          <div>
            <Text size="xs" c="dimmed">
              ISBN
            </Text>
            <Text ff="monospace" fw={600}>
              {book.isbn}
            </Text>
          </div>
          <div>
            <Text size="xs" c="dimmed">
              Category
            </Text>
            <Text fw={500}>{book.categoryName}</Text>
          </div>
          <div>
            <Text size="xs" c="dimmed">
              Copies Available
            </Text>
            <Text fw={600}>
              {book.availableCopies} / {book.totalCopies}
            </Text>
          </div>
        </Group>
      </Paper>

      <Paper className="lms-card" p="md" radius="xs">
        <Title order={4} mb="sm">
          Physical Copies
        </Title>
        <Table>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Copy ID</Table.Th>
              <Table.Th>Shelf Call Number</Table.Th>
              <Table.Th>Status</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {book.copies.map((cp) => (
              <Table.Tr key={cp.copyId}>
                <Table.Td>#{cp.copyId}</Table.Td>
                <Table.Td>
                  <SpineCallNumber location={cp.shelfLocation} />
                </Table.Td>
                <Table.Td>
                  <CopyStatusBadge status={cp.status} />
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Paper>
    </Stack>
  );
}
