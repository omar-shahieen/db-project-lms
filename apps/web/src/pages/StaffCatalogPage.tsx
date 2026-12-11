import { useState, type FormEvent } from 'react';
import {
  Button,
  Group,
  Modal,
  MultiSelect,
  NumberInput,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LIMITS, type BookSummary, type CreateBookDto } from '@library-lms/shared';
import { Plus, Search } from 'lucide-react';
import { Link } from 'react-router';
import { DataTable, PageHeader } from '../components/ui';
import { apiFetch } from '../lib/api';
import { useAuth } from '../lib/auth-context';
import { notifyError, notifySuccess } from '../lib/notify';

const EMPTY_FORM = {
  isbn: '',
  title: '',
  publicationYear: '' as number | string,
  categoryId: null as string | null,
  publisherId: null as string | null,
  authorIds: [] as string[],
  initialCopyCount: 1 as number | string,
};

export function StaffCatalogPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [opened, { open, close }] = useDisclosure(false);
  const [search, setSearch] = useState('');
  const [archiving, setArchiving] = useState<BookSummary | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const set = (changes: Partial<typeof EMPTY_FORM>) => setForm((prev) => ({ ...prev, ...changes }));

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

  const onSuccess = (message: string) => () => {
    notifySuccess(message);
    queryClient.invalidateQueries({ queryKey: ['books'] });
  };

  const createBook = useMutation({
    mutationFn: (dto: CreateBookDto) =>
      apiFetch('/api/books', { method: 'POST', body: JSON.stringify(dto) }),
    onSuccess: () => {
      onSuccess('Book added')();
      setForm(EMPTY_FORM);
      close();
    },
    onError: notifyError,
  });

  const archive = useMutation({
    mutationFn: (bookId: number) => apiFetch(`/api/books/${bookId}`, { method: 'DELETE' }),
    onSuccess: onSuccess('Book archived'),
    onError: notifyError,
    onSettled: () => setArchiving(null),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    createBook.mutate({
      isbn: form.isbn,
      title: form.title,
      publicationYear: Number(form.publicationYear) || null,
      categoryId: Number(form.categoryId),
      publisherId: Number(form.publisherId),
      authorIds: form.authorIds.map(Number),
      initialCopyCount: Number(form.initialCopyCount) || 0,
    });
  };

  const query = search.trim().toLowerCase();
  const books = (booksQuery.data ?? []).filter((b) =>
    [b.title, b.authors, b.isbn, b.categoryName].some((v) => v.toLowerCase().includes(query)),
  );

  return (
    <Stack>
      <PageHeader title="Manage Books">
        <Button leftSection={<Plus size={16} />} onClick={open}>
          Add book
        </Button>
      </PageHeader>

      <TextInput
        aria-label="Search books"
        placeholder="Search title, author, ISBN or category"
        leftSection={<Search size={16} />}
        value={search}
        onChange={(e) => setSearch(e.currentTarget.value)}
      />

      <DataTable columns={['Title', 'ISBN', 'Category', 'Available', 'Action']}>
        {books.map((b) => (
          <Table.Tr key={b.bookId}>
            <Table.Td>
              <Text size="sm" fw={600}>
                {b.title}
              </Text>
              <Text size="xs" c="dimmed">
                {b.authors}
              </Text>
            </Table.Td>
            <Table.Td ff="monospace">{b.isbn}</Table.Td>
            <Table.Td>{b.categoryName}</Table.Td>
            <Table.Td>
              {b.availableCopies} / {b.totalCopies}
            </Table.Td>
            <Table.Td>
              <Group gap="xs" wrap="nowrap">
                <Button component={Link} to={`/books/${b.bookId}`} size="xs" variant="light">
                  View
                </Button>
                {user?.role === 'admin' && (
                  <Button
                    size="xs"
                    variant="light"
                    color="crimson"
                    onClick={() => setArchiving(b)}
                  >
                    Archive
                  </Button>
                )}
              </Group>
            </Table.Td>
          </Table.Tr>
        ))}
      </DataTable>

      <Modal opened={archiving !== null} onClose={() => setArchiving(null)} title="Archive book">
        <Stack gap="sm">
          <Text size="sm">
            Archive <strong>{archiving?.title}</strong>? It is removed from the catalog. Loan and fine
            history is kept.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setArchiving(null)}>
              Cancel
            </Button>
            <Button
              color="crimson"
              loading={archive.isPending}
              onClick={() => archiving && archive.mutate(archiving.bookId)}
            >
              Archive
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Modal opened={opened} onClose={close} title="Add book">
        <form onSubmit={submit}>
          <Stack gap="sm">
            <TextInput
              label="ISBN"
              required
              value={form.isbn}
              onChange={(e) => set({ isbn: e.currentTarget.value })}
            />
            <TextInput
              label="Title"
              required
              value={form.title}
              onChange={(e) => set({ title: e.currentTarget.value })}
            />
            <NumberInput
              label="Publication year"
              min={LIMITS.publicationYearMin}
              max={LIMITS.publicationYearMax}
              value={form.publicationYear}
              onChange={(publicationYear) => set({ publicationYear })}
            />
            <Select
              label="Category"
              required
              data={(metaQuery.data?.categories ?? []).map((c) => ({
                value: String(c.categoryId),
                label: c.name,
              }))}
              value={form.categoryId}
              onChange={(categoryId) => set({ categoryId })}
            />
            <Select
              label="Publisher"
              required
              data={(metaQuery.data?.publishers ?? []).map((p) => ({
                value: String(p.publisherId),
                label: p.name,
              }))}
              value={form.publisherId}
              onChange={(publisherId) => set({ publisherId })}
            />
            <MultiSelect
              label="Authors"
              required
              data={(metaQuery.data?.authors ?? []).map((a) => ({
                value: String(a.authorId),
                label: a.name,
              }))}
              value={form.authorIds}
              onChange={(authorIds) => set({ authorIds })}
            />
            <NumberInput
              label="Initial copies"
              min={0}
              max={LIMITS.initialCopiesMax}
              allowDecimal={false}
              value={form.initialCopyCount}
              onChange={(initialCopyCount) => set({ initialCopyCount })}
            />
            <Button type="submit" loading={createBook.isPending}>
              Save
            </Button>
          </Stack>
        </form>
      </Modal>
    </Stack>
  );
}
