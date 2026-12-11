import { useState } from 'react';
import {
  Badge,
  Button,
  Checkbox,
  Group,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { useQuery } from '@tanstack/react-query';
import type { BookSummary } from '@library-lms/shared';
import { Search } from 'lucide-react';
import { Link } from 'react-router';
import { BookCover } from '../components/BookCover';
import { PageHeader } from '../components/ui';
import { apiFetch } from '../lib/api';
import { useAuth } from '../lib/auth-context';
import { useReserve } from '../lib/use-reserve';

export function CatalogPage() {
  const { user } = useAuth();
  const reserve = useReserve();
  const [search, setSearch] = useState('');
  const [debounced] = useDebouncedValue(search, 250);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [availableOnly, setAvailableOnly] = useState(false);

  const metaQuery = useQuery({
    queryKey: ['books', 'meta'],
    queryFn: () =>
      apiFetch<{ categories: { categoryId: number; name: string }[] }>('/api/books/meta'),
  });

  const booksQuery = useQuery({
    queryKey: ['books', debounced, categoryId, availableOnly],
    queryFn: () => {
      const params = new URLSearchParams();
      if (debounced) params.set('q', debounced);
      if (categoryId) params.set('categoryId', categoryId);
      if (availableOnly) params.set('availableOnly', 'true');
      return apiFetch<BookSummary[]>(`/api/books?${params}`);
    },
  });

  return (
    <Stack>
      <PageHeader title="Catalog" />

      <Group>
        <TextInput
          aria-label="Search books"
          placeholder="Search title, author or ISBN"
          leftSection={<Search size={16} />}
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
          flex="1 1 220px"
        />
        <Select
          aria-label="Category"
          placeholder="All categories"
          clearable
          data={(metaQuery.data?.categories ?? []).map((c) => ({
            value: String(c.categoryId),
            label: c.name,
          }))}
          value={categoryId}
          onChange={setCategoryId}
        />
        <Checkbox
          label="Available only"
          checked={availableOnly}
          onChange={(e) => setAvailableOnly(e.currentTarget.checked)}
        />
      </Group>

      <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }}>
        {(booksQuery.data ?? []).map((book) => (
          <Paper key={book.bookId} withBorder p="md">
            <Group align="flex-start" wrap="nowrap">
              <Link to={`/books/${book.bookId}`}>
                <BookCover isbn={book.isbn} title={book.title} />
              </Link>
              <Stack gap={6} align="flex-start" miw={0}>
                <Text component={Link} to={`/books/${book.bookId}`} fw={700} c="inherit" lineClamp={2}>
                  {book.title}
                </Text>
                <Text size="sm" c="dimmed" lineClamp={1}>
                  {book.authors}
                </Text>
                <Badge variant="light" color={book.availableCopies > 0 ? 'buckram' : 'brass'}>
                  {book.availableCopies} of {book.totalCopies} available
                </Badge>
                {user?.role === 'member' && book.availableCopies === 0 && (
                  <Button
                    size="xs"
                    color="brass"
                    loading={reserve.isPending}
                    onClick={() => reserve.mutate(book.bookId)}
                  >
                    Reserve
                  </Button>
                )}
              </Stack>
            </Group>
          </Paper>
        ))}
      </SimpleGrid>
    </Stack>
  );
}
