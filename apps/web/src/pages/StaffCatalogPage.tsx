import { useState } from 'react';
import {
  Button,
  Group,
  Modal,
  MultiSelect,
  NumberInput,
  Paper,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { BookSummary, CreateBookDto } from '@library-lms/shared';
import { Link } from 'react-router';
import { apiFetch, ApiError } from '../lib/api';
import { useAuth } from '../lib/auth-context';
import { SpineCallNumber } from '../components/StatusBadges';

export function StaffCatalogPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [opened, { open, close }] = useDisclosure(false);
  const [isbn, setIsbn] = useState('');
  const [title, setTitle] = useState('');
  const [year, setYear] = useState<number | string>(2025);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [publisherId, setPublisherId] = useState<string | null>(null);
  const [authorIds, setAuthorIds] = useState<string[]>([]);
  const [shelfLocation, setShelfLocation] = useState('CS-100-A1');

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
    onSuccess: () => {
      notifications.show({
        title: 'Book soft-deleted',
        message: 'Removed from active catalog.',
        color: 'buckram',
      });
      queryClient.invalidateQueries({ queryKey: ['books'] });
    },
  });

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <div>
          <Title order={2}>Catalog Management</Title>
          <Text size="sm" c="dimmed">
            Add new titles, inspect shelf availability, and manage inventory.
          </Text>
        </div>
        <Button color="buckram" onClick={open}>
          Add Book
        </Button>
      </Group>

      <Paper className="lms-card" p="md" radius="xs">
        <Table striped>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Call No.</Table.Th>
              <Table.Th>Title</Table.Th>
              <Table.Th>ISBN</Table.Th>
              <Table.Th>Category</Table.Th>
              <Table.Th>Copies</Table.Th>
              <Table.Th>Action</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {(booksQuery.data ?? []).map((b) => (
              <Table.Tr key={b.bookId}>
                <Table.Td>
                  {b.primaryShelfLocation ? (
                    <SpineCallNumber location={b.primaryShelfLocation} />
                  ) : (
                    '—'
                  )}
                </Table.Td>
                <Table.Td fw={600}>{b.title}</Table.Td>
                <Table.Td ff="monospace">{b.isbn}</Table.Td>
                <Table.Td>{b.categoryName}</Table.Td>
                <Table.Td>
                  {b.availableCopies} / {b.totalCopies}
                </Table.Td>
                <Table.Td>
                  <Group gap="xs">
                    <Button
                      component={Link}
                      to={`/books/${b.bookId}`}
                      size="xs"
                      variant="outline"
                      color="dark"
                    >
                      Copies
                    </Button>
                    {user?.role === 'admin' && (
                      <Button
                        size="xs"
                        variant="outline"
                        color="crimson"
                        onClick={() => deleteMutation.mutate(b.bookId)}
                      >
                        Archive
                      </Button>
                    )}
                  </Group>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Paper>

      <Modal opened={opened} onClose={close} title="Add New Book">
        <Stack gap="sm">
          <TextInput
            label="ISBN"
            required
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
          <TextInput
            label="Initial Copy Shelf Location"
            value={shelfLocation}
            onChange={(e) => setShelfLocation(e.currentTarget.value)}
          />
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
                initialCopies: shelfLocation ? [{ shelfLocation }] : [],
              })
            }
          >
            Save Book
          </Button>
        </Stack>
      </Modal>
    </Stack>
  );
}
