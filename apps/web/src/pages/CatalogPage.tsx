import { useState } from 'react';
import {
  Badge,
  Button,
  Checkbox,
  Group,
  Paper,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { BookSummary } from '@library-lms/shared';
import { Link } from 'react-router';
import { apiFetch, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth-context';
import { SpineCallNumber } from '../components/StatusBadges';

export function CatalogPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [debounced] = useDebouncedValue(search, 250);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [availableOnly, setAvailableOnly] = useState(false);

  const metaQuery = useQuery({
    queryKey: ['books', 'meta'],
    queryFn: () =>
      apiFetch<{
        categories: { categoryId: number; name: string }[];
      }>('/api/books/meta'),
  });

  const booksQuery = useQuery({
    queryKey: ['books', debounced, categoryId, availableOnly],
    queryFn: () => {
      const params = new URLSearchParams();
      if (debounced) params.set('q', debounced);
      if (categoryId) params.set('categoryId', categoryId);
      if (availableOnly) params.set('availableOnly', 'true');
      return apiFetch<BookSummary[]>(`/api/books?${params.toString()}`);
    },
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
        message: 'You have been added to the hold queue.',
        color: 'buckram',
      });
      queryClient.invalidateQueries({ queryKey: ['reservations'] });
    },
    onError: (err) => {
      notifications.show({
        title: 'Cannot reserve title',
        message: err instanceof ApiError ? err.message : 'Request failed',
        color: 'crimson',
      });
    },
  });

  const categoryOptions = (metaQuery.data?.categories ?? []).map((c) => ({
    value: String(c.categoryId),
    label: c.name,
  }));

  return (
    <Stack gap="md">
      <div>
        <Title order={2}>Library Catalog</Title>
        <Text size="sm" c="dimmed" className="lms-prose">
          Search by title, author, or ISBN. Titles with zero available copies can
          be reserved for pickup.
        </Text>
      </div>

      <Paper className="lms-card" p="md" radius="xs">
        <Group align="flex-end" wrap="wrap">
          <TextInput
            label="Find a book"
            placeholder="Title, author, or ISBN..."
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
            style={{ flex: 1, minWidth: 240 }}
          />
          <Select
            label="Category"
            placeholder="All categories"
            clearable
            data={categoryOptions}
            value={categoryId}
            onChange={setCategoryId}
            w={220}
          />
          <Checkbox
            label="Available only"
            checked={availableOnly}
            onChange={(e) => setAvailableOnly(e.currentTarget.checked)}
            mb={6}
          />
        </Group>
      </Paper>

      <Paper className="lms-card" p="md" radius="xs">
        <Table striped highlightOnHover>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Call No.</Table.Th>
              <Table.Th>Title & Authors</Table.Th>
              <Table.Th>Category</Table.Th>
              <Table.Th>Year</Table.Th>
              <Table.Th>Availability</Table.Th>
              <Table.Th>Action</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {(booksQuery.data ?? []).map((book) => (
              <Table.Tr key={book.bookId}>
                <Table.Td>
                  {book.primaryShelfLocation ? (
                    <SpineCallNumber location={book.primaryShelfLocation} />
                  ) : (
                    '—'
                  )}
                </Table.Td>
                <Table.Td>
                  <Text fw={600} size="sm">
                    {book.title}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {book.authors} · <span style={{ fontFamily: 'JetBrains Mono' }}>{book.isbn}</span>
                  </Text>
                </Table.Td>
                <Table.Td>
                  <Text size="sm">{book.categoryName}</Text>
                </Table.Td>
                <Table.Td>
                  <Text size="sm">{book.publicationYear ?? '—'}</Text>
                </Table.Td>
                <Table.Td>
                  {book.availableCopies > 0 ? (
                    <Badge color="buckram" variant="outline" radius="xs">
                      ● {book.availableCopies} of {book.totalCopies} Available
                    </Badge>
                  ) : (
                    <Badge color="dark" variant="outline" radius="xs">
                      ↗ 0 of {book.totalCopies} All Loaned
                    </Badge>
                  )}
                </Table.Td>
                <Table.Td>
                  <Group gap="xs">
                    <Button
                      component={Link}
                      to={`/books/${book.bookId}`}
                      size="xs"
                      variant="outline"
                      color="dark"
                    >
                      View
                    </Button>
                    {user?.role === 'member' && book.availableCopies === 0 && (
                      <Button
                        size="xs"
                        color="brass"
                        loading={reserveMutation.isPending}
                        onClick={() => reserveMutation.mutate(book.bookId)}
                      >
                        Reserve title
                      </Button>
                    )}
                  </Group>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Paper>
    </Stack>
  );
}
