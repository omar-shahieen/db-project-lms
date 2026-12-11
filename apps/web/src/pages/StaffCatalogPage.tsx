import { useState } from 'react';
import {
  Badge,
  Button,
  Grid,
  Group,
  Modal,
  MultiSelect,
  NumberInput,
  Paper,
  Progress,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  ThemeIcon,
  Title,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { BookSummary, CreateBookDto } from '@library-lms/shared';
import {
  Archive,
  BookOpen,
  Layers,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router';
import { BookCover } from '../components/BookCover';
import { ApiError, apiFetch } from '../lib/api';
import { useAuth } from '../lib/auth-context';

export function StaffCatalogPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [archiving, setArchiving] = useState<BookSummary | null>(null);
  const [opened, { open, close }] = useDisclosure(false);
  const [search, setSearch] = useState('');
  const [isbn, setIsbn] = useState('');
  const [title, setTitle] = useState('');
  const [year, setYear] = useState<number | string>(new Date().getFullYear());
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [publisherId, setPublisherId] = useState<string | null>(null);
  const [authorIds, setAuthorIds] = useState<string[]>([]);
  const [copyCount, setCopyCount] = useState<number | string>(1);

  const booksQuery = useQuery({
    queryKey: ['books', 'staff'],
    queryFn: () => apiFetch<BookSummary[]>('/api/books'),
  });

  const metaQuery = useQuery({
    queryKey: ['books', 'meta'],
    queryFn: () =>
      apiFetch<{
        categories: { categoryId: number; name: string }[];
        publishers: { publisherId: number; name: string }[];
        authors: { authorId: number; name: string }[];
      }>('/api/books/meta'),
  });

  const createBookMutation = useMutation({
    mutationFn: (dto: CreateBookDto) =>
      apiFetch('/api/books', {
        method: 'POST',
        body: JSON.stringify(dto),
      }),
    onSuccess: () => {
      notifications.show({
        title: 'Book added',
        message: 'Title and initial physical copy added to catalog.',
        color: 'buckram',
      });
      close();
      setIsbn('');
      setTitle('');
      queryClient.invalidateQueries({ queryKey: ['books'] });
    },
    onError: (err) => {
      notifications.show({
        title: 'Error adding book',
        message: err instanceof ApiError ? err.message : 'Request failed',
        color: 'crimson',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (bookId: number) =>
      apiFetch(`/api/books/${bookId}`, { method: 'DELETE' }),
    onSettled: () => setArchiving(null),
    onError: (err) => {
      notifications.show({ title: 'Cannot archive', message: err.message, color: 'crimson' });
    },
    onSuccess: () => {
      notifications.show({
        title: 'Book soft-deleted',
        message: 'Removed from active catalog.',
        color: 'buckram',
      });
      queryClient.invalidateQueries({ queryKey: ['books'] });
    },
  });

  const allBooks = booksQuery.data ?? [];
  const filteredBooks = allBooks.filter((b) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      b.title.toLowerCase().includes(q) ||
      b.authors.toLowerCase().includes(q) ||
      b.isbn.toLowerCase().includes(q) ||
      b.categoryName.toLowerCase().includes(q)
    );
  });

  const totalCopies = allBooks.reduce((s, b) => s + b.totalCopies, 0);
  const availableCopies = allBooks.reduce((s, b) => s + b.availableCopies, 0);

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end" wrap="wrap">
        <div>
          <Group gap="xs" mb={4}>
            <Badge color="buckram" variant="light">
              INVENTORY CONTROL
            </Badge>
          </Group>
          <Title order={2}>Catalog Management</Title>
          <Text size="sm" c="dimmed">
            Add new titles, inspect shelf availability, and manage barcoded
            inventory.
          </Text>
        </div>
        <Button
          color="buckram"
          leftSection={<Plus size={16} />}
          onClick={open}
        >
          Add Book
        </Button>
      </Group>

      {/* Inventory KPI Strip */}
      <Grid gap="md">
        <Grid.Col span={{ base: 12, sm: 4 }}>
          <Paper className="lms-kpi-card" p="md">
            <Group justify="space-between">
              <div>
                <Text size="xs" c="dimmed" fw={700} tt="uppercase">
                  Active Catalog Titles
                </Text>
                <Title order={3} mt={2}>
                  {allBooks.length}
                </Title>
              </div>
              <ThemeIcon size={38} radius="md" variant="light" color="buckram">
                <BookOpen size={20} />
              </ThemeIcon>
            </Group>
          </Paper>
        </Grid.Col>
        <Grid.Col span={{ base: 12, sm: 4 }}>
          <Paper className="lms-kpi-card" p="md">
            <Group justify="space-between">
              <div>
                <Text size="xs" c="dimmed" fw={700} tt="uppercase">
                  Total Physical Copies
                </Text>
                <Title order={3} mt={2}>
                  {totalCopies}
                </Title>
              </div>
              <ThemeIcon size={38} radius="md" variant="light" color="royal">
                <Layers size={20} />
              </ThemeIcon>
            </Group>
          </Paper>
        </Grid.Col>
        <Grid.Col span={{ base: 12, sm: 4 }}>
          <Paper className="lms-kpi-card" p="md">
            <Group justify="space-between">
              <div>
                <Text size="xs" c="dimmed" fw={700} tt="uppercase">
                  Copies Ready on Shelf
                </Text>
                <Title order={3} mt={2} c="buckram.7">
                  {availableCopies}
                </Title>
              </div>
              <ThemeIcon size={38} radius="md" variant="light" color="teal">
                <Sparkles size={20} />
              </ThemeIcon>
            </Group>
          </Paper>
        </Grid.Col>
      </Grid>

      <Paper className="lms-card" p={{ base: 'sm', sm: 'lg' }}>
        <Group justify="space-between" mb="md" wrap="wrap" gap="sm">
          <TextInput
            placeholder="Filter catalog by title, author, ISBN, or category..."
            leftSection={<Search size={16} />}
            value={search}
            onChange={(e) => setSearch(e.currentTarget.value)}
            w={{ base: '100%', sm: 'auto' }}
            style={{ flex: '1 1 240px', maxWidth: 420 }}
          />
          <Badge variant="outline" color="gray">
            Showing {filteredBooks.length} of {allBooks.length} Titles
          </Badge>
        </Group>

        <Table.ScrollContainer minWidth={720}>
          <Table striped highlightOnHover verticalSpacing="sm">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Cover</Table.Th>
              <Table.Th>Title & Authors</Table.Th>
              <Table.Th>ISBN</Table.Th>
              <Table.Th>Category</Table.Th>
              <Table.Th>Copies</Table.Th>
              <Table.Th>Action</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {filteredBooks.map((b) => {
              const ratio =
                b.totalCopies > 0
                  ? Math.round((b.availableCopies / b.totalCopies) * 100)
                  : 0;
              return (
                <Table.Tr key={b.bookId}>
                  <Table.Td w={56}>
                    <BookCover
                      isbn={b.isbn}
                      title={b.title}
                      authors={b.authors}
                      size="xs"
                    />
                  </Table.Td>
                  <Table.Td>
                    <Text fw={600} size="sm">
                      {b.title}
                    </Text>
                    <Text size="xs" c="dimmed">
                      {b.authors} ({b.publicationYear ?? 'N/A'})
                    </Text>
                  </Table.Td>
                  <Table.Td ff="monospace" fz="xs">
                    {b.isbn}
                  </Table.Td>
                  <Table.Td>
                    <Badge variant="light" color="buckram" size="sm">
                      {b.categoryName}
                    </Badge>
                  </Table.Td>
                  <Table.Td w={140}>
                    <Group justify="space-between" mb={4}>
                      <Text size="xs" fw={600}>
                        {b.availableCopies} / {b.totalCopies}
                      </Text>
                      <Text size="xs" c="dimmed">
                        {ratio}%
                      </Text>
                    </Group>
                    <Progress
                      value={ratio}
                      color={b.availableCopies > 0 ? 'buckram' : 'brass'}
                      size="xs"
                      radius="xl"
                    />
                  </Table.Td>
                  <Table.Td>
                    <Group gap="xs">
                      <Button
                        component={Link}
                        to={`/books/${b.bookId}`}
                        size="xs"
                        variant="light"
                        color="buckram"
                      >
                        Copies
                      </Button>
                      {user?.role === 'admin' && (
                        <Button
                          size="xs"
                          variant="light"
                          color="crimson"
                          leftSection={<Archive size={13} />}
                          onClick={() => setArchiving(b)}
                        >
                          Archive
                        </Button>
                      )}
                    </Group>
                  </Table.Td>
                </Table.Tr>
              );
            })}
          </Table.Tbody>
        </Table>
        </Table.ScrollContainer>
      </Paper>

      <Modal opened={opened} onClose={close} title="Add New Book">
        <Stack gap="sm">
          <TextInput
            label="ISBN"
            required
            placeholder="978-0132350884"
            value={isbn}
            onChange={(e) => setIsbn(e.currentTarget.value)}
          />
          <TextInput
            label="Title"
            required
            value={title}
            onChange={(e) => setTitle(e.currentTarget.value)}
          />
          <NumberInput
            label="Publication Year"
            value={year}
            onChange={setYear}
            min={1450}
            max={2100}
          />
          <Select
            label="Category"
            required
            data={(metaQuery.data?.categories ?? []).map((c) => ({
              value: String(c.categoryId),
              label: c.name,
            }))}
            value={categoryId}
            onChange={setCategoryId}
          />
          <Select
            label="Publisher"
            required
            data={(metaQuery.data?.publishers ?? []).map((p) => ({
              value: String(p.publisherId),
              label: p.name,
            }))}
            value={publisherId}
            onChange={setPublisherId}
          />
          <MultiSelect
            label="Authors"
            required
            data={(metaQuery.data?.authors ?? []).map((a) => ({
              value: String(a.authorId),
              label: a.name,
            }))}
            value={authorIds}
            onChange={setAuthorIds}
          />
          <NumberInput label="Copies" min={0} value={copyCount} onChange={setCopyCount} />
          <Button
            color="buckram"
            loading={createBookMutation.isPending}
            onClick={() =>
              createBookMutation.mutate({
                isbn,
                title,
                publicationYear: Number(year) || null,
                categoryId: Number(categoryId),
                publisherId: Number(publisherId),
                authorIds: authorIds.map(Number),
                initialCopyCount: Number(copyCount),
              })
            }
          >
            Save Book
          </Button>
        </Stack>
      </Modal>
      <Modal opened={archiving !== null} onClose={() => setArchiving(null)} title="Archive book">
        <Stack gap="sm">
          <Text size="sm">
            Archive <strong>{archiving?.title}</strong>? It disappears from the catalog; its loan history
            is kept.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setArchiving(null)}>
              Cancel
            </Button>
            <Button
              color="crimson"
              loading={deleteMutation.isPending}
              onClick={() => archiving && deleteMutation.mutate(archiving.bookId)}
            >
              Archive
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}
