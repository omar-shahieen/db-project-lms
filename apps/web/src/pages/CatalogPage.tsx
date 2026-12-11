import { useState } from 'react';
import {
  Badge,
  Button,
  Checkbox,
  Divider,
  Grid,
  Group,
  Paper,
  SegmentedControl,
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
import {
  BookmarkPlus,
  BookOpen,
  LayoutGrid,
  List,
  Search,
  Star,
} from 'lucide-react';
import { Link } from 'react-router';
import { BookCover, getBookRichMeta } from '../components/BookCover';
import { SpineCallNumber } from '../components/StatusBadges';
import { ApiError, apiFetch } from '../lib/api';
import { useAuth } from '../lib/auth-context';

export function CatalogPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [debounced] = useDebouncedValue(search, 250);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [availableOnly, setAvailableOnly] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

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

  const categories = metaQuery.data?.categories ?? [];
  const categoryOptions = categories.map((c) => ({
    value: String(c.categoryId),
    label: c.name,
  }));

  const books = booksQuery.data ?? [];

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end" wrap="wrap">
        <div>
          <Title order={2}>Library Catalog</Title>
          <Text size="sm" c="dimmed" className="lms-prose">
            Search by title, author, or ISBN. Titles with zero available copies
            can be reserved for pickup.
          </Text>
        </div>
        <Badge variant="light" color="buckram" size="md">
          {books.length} Titles
        </Badge>
      </Group>

      {/* Search & Filter Toolbar */}
      <Paper className="lms-card" p="md">
        <Stack gap="sm">
          <Group align="flex-end" justify="space-between" wrap="wrap" gap="sm">
            <TextInput
              label="Find a book"
              placeholder="Title, author, or ISBN..."
              leftSection={<Search size={16} />}
              value={search}
              onChange={(e) => setSearch(e.currentTarget.value)}
              w={{ base: '100%', sm: 'auto' }}
              style={{ flex: '1 1 220px' }}
            />
            <Select
              label="Category"
              placeholder="All categories"
              clearable
              data={categoryOptions}
              value={categoryId}
              onChange={setCategoryId}
              w={{ base: '100%', xs: '48%', sm: 210 }}
            />
            <Group justify="space-between" w={{ base: '100%', sm: 'auto' }} gap="md">
              <Checkbox
                label="Available only"
                checked={availableOnly}
                onChange={(e) => setAvailableOnly(e.currentTarget.checked)}
              />
              <SegmentedControl
                value={viewMode}
                onChange={(val) => setViewMode(val as 'grid' | 'table')}
                data={[
                  {
                    value: 'grid',
                    label: (
                      <Group gap={6} wrap="nowrap">
                        <LayoutGrid size={14} />
                        <span>Covers</span>
                      </Group>
                    ),
                  },
                  {
                    value: 'table',
                    label: (
                      <Group gap={6} wrap="nowrap">
                        <List size={14} />
                        <span>Table</span>
                      </Group>
                    ),
                  },
                ]}
              />
            </Group>
          </Group>

          {/* Quick Category Pills */}
          {categories.length > 0 && (
            <Group gap={6} wrap="wrap">
              <Button
                size="compact-xs"
                variant={categoryId === null ? 'filled' : 'subtle'}
                color={categoryId === null ? 'buckram' : 'gray'}
                radius="xl"
                onClick={() => setCategoryId(null)}
              >
                All Subjects
              </Button>
              {categories.map((cat) => {
                const active = categoryId === String(cat.categoryId);
                return (
                  <Button
                    key={cat.categoryId}
                    size="compact-xs"
                    variant={active ? 'filled' : 'light'}
                    color={active ? 'buckram' : 'gray'}
                    radius="xl"
                    onClick={() =>
                      setCategoryId(active ? null : String(cat.categoryId))
                    }
                  >
                    {cat.name}
                  </Button>
                );
              })}
            </Group>
          )}
        </Stack>
      </Paper>

      {/* Visual Book Cover Grid View */}
      {viewMode === 'grid' ? (
        <Grid gap="lg">
          {books.map((book) => {
            const rich = getBookRichMeta(book.isbn, book.title);
            const isAvailable = book.availableCopies > 0;
            return (
              <Grid.Col
                key={book.bookId}
                span={{ base: 12, sm: 6, lg: 4 }}
              >
                <Paper
                  className="lms-card-interactive"
                  p="md"
                  h="100%"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                  }}
                >
                  <div>
                    <Group align="flex-start" wrap="nowrap" gap="md">
                      <Link
                        to={`/books/${book.bookId}`}
                        style={{ textDecoration: 'none' }}
                      >
                        <BookCover
                          isbn={book.isbn}
                          title={book.title}
                          authors={book.authors}
                          size="md"
                        />
                      </Link>

                      <Stack gap={6} style={{ flex: 1, minWidth: 0 }}>
                        <Group justify="space-between" gap={4} wrap="wrap">
                          <Badge
                            size="xs"
                            variant="light"
                            color="buckram"
                            radius="sm"
                          >
                            {book.categoryName}
                          </Badge>
                          <Group gap={3}>
                            <Star
                              size={12}
                              fill="currentColor"
                              style={{ color: 'var(--lms-amber)' }}
                            />
                            <Text size="xs" fw={700}>
                              {rich.rating.toFixed(1)}
                            </Text>
                          </Group>
                        </Group>

                        <Text
                          component={Link}
                          to={`/books/${book.bookId}`}
                          fw={700}
                          size="md"
                          lineClamp={2}
                          style={{
                            color: 'var(--lms-ink)',
                            textDecoration: 'none',
                            lineHeight: 1.3,
                          }}
                        >
                          {book.title}
                        </Text>

                        <Text size="xs" c="dimmed" lineClamp={1} fw={500}>
                          {book.authors}
                        </Text>

                        <Group gap={6} mt={2}>
                          {book.primaryShelfLocation && (
                            <SpineCallNumber
                              location={book.primaryShelfLocation}
                            />
                          )}
                          <Text size="xs" c="dimmed">
                            {book.publicationYear ?? '—'} · {rich.pages}p
                          </Text>
                        </Group>
                      </Stack>
                    </Group>

                    <Text
                      size="xs"
                      c="dimmed"
                      lineClamp={2}
                      mt="sm"
                      style={{ lineHeight: 1.5 }}
                    >
                      {rich.synopsis}
                    </Text>
                  </div>

                  <div>
                    <Divider my="sm" color="var(--lms-border)" />
                    <Group justify="space-between" align="center">
                      {isAvailable ? (
                        <Badge color="buckram" variant="light" radius="sm">
                          ● {book.availableCopies} of {book.totalCopies}{' '}
                          Available
                        </Badge>
                      ) : (
                        <Badge color="brass" variant="light" radius="sm">
                          ↗ 0 of {book.totalCopies} All Loaned
                        </Badge>
                      )}

                      <Group gap="xs">
                        <Button
                          component={Link}
                          to={`/books/${book.bookId}`}
                          size="xs"
                          variant="light"
                          color="buckram"
                          leftSection={<BookOpen size={14} />}
                        >
                          View
                        </Button>
                        {user?.role === 'member' &&
                          book.availableCopies === 0 && (
                            <Button
                              size="xs"
                              color="brass"
                              leftSection={<BookmarkPlus size={14} />}
                              loading={reserveMutation.isPending}
                              onClick={() =>
                                reserveMutation.mutate(book.bookId)
                              }
                            >
                              Reserve title
                            </Button>
                          )}
                      </Group>
                    </Group>
                  </div>
                </Paper>
              </Grid.Col>
            );
          })}
        </Grid>
      ) : (
        <Paper className="lms-card" p={{ base: 'sm', sm: 'md' }}>
          <Table.ScrollContainer minWidth={720}>
            <Table striped highlightOnHover verticalSpacing="sm">
              <Table.Thead>
              <Table.Tr>
                <Table.Th>Cover</Table.Th>
                <Table.Th>Call No.</Table.Th>
                <Table.Th>Title & Authors</Table.Th>
                <Table.Th>Category</Table.Th>
                <Table.Th>Year</Table.Th>
                <Table.Th>Availability</Table.Th>
                <Table.Th>Action</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {books.map((book) => (
                <Table.Tr key={book.bookId}>
                  <Table.Td w={60}>
                    <BookCover
                      isbn={book.isbn}
                      title={book.title}
                      authors={book.authors}
                      size="xs"
                    />
                  </Table.Td>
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
                      {book.authors} ·{' '}
                      <span style={{ fontFamily: 'JetBrains Mono' }}>
                        {book.isbn}
                      </span>
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Badge variant="light" color="buckram" size="sm">
                      {book.categoryName}
                    </Badge>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm">{book.publicationYear ?? '—'}</Text>
                  </Table.Td>
                  <Table.Td>
                    {book.availableCopies > 0 ? (
                      <Badge color="buckram" variant="light" radius="sm">
                        ● {book.availableCopies} of {book.totalCopies} Available
                      </Badge>
                    ) : (
                      <Badge color="brass" variant="light" radius="sm">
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
                        variant="light"
                        color="buckram"
                      >
                        View
                      </Button>
                      {user?.role === 'member' &&
                        book.availableCopies === 0 && (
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
          </Table.ScrollContainer>
        </Paper>
      )}
    </Stack>
  );
}
