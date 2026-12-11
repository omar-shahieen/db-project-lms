import { useState } from 'react';
import { Button, Group, Paper, SimpleGrid, Stack, Table, Text, Title } from '@mantine/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { BookCopy, BookDetail } from '@library-lms/shared';
import { ArrowLeft, Pencil, Plus } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { BookCover } from '../components/BookCover';
import { EditBookModal } from '../components/EditBookModal';
import { CopyStatusBadge } from '../components/StatusBadges';
import { DataTable } from '../components/ui';
import { apiFetch } from '../lib/api';
import { useAuth } from '../lib/auth-context';
import { notifyError, notifySuccess } from '../lib/notify';
import { useReserve } from '../lib/use-reserve';

export function BookDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const reserve = useReserve();
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const isStaff = user?.role === 'staff' || user?.role === 'admin';

  const copyChanged = (message: string) => () => {
    notifySuccess(message);
    queryClient.invalidateQueries({ queryKey: ['books'] });
  };
  const addCopy = useMutation({
    mutationFn: () => apiFetch(`/api/books/${id}/copies`, { method: 'POST' }),
    onSuccess: copyChanged('Copy added'),
    onError: notifyError,
  });
  const setStatus = useMutation({
    mutationFn: ({ copyId, status }: Pick<BookCopy, 'copyId' | 'status'>) =>
      apiFetch(`/api/copies/${copyId}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    onSuccess: copyChanged('Copy updated'),
    onError: notifyError,
  });

  const bookQuery = useQuery({
    queryKey: ['books', id],
    queryFn: () => apiFetch<BookDetail>(`/api/books/${id}`),
  });

  const book = bookQuery.data;
  if (!book) {
    return <Text>{bookQuery.isError ? 'Book not found.' : 'Loading...'}</Text>;
  }

  const details: [string, string | number | null][] = [
    ['Category', book.categoryName],
    ['ISBN', book.isbn],
    ['Publisher', book.publisherName],
    ['Published', book.publicationYear],
    ['Edition', book.edition],
    ['Pages', book.pageCount],
    ['Language', book.language],
    ['Rating', book.rating === null ? null : `${book.rating.toFixed(1)} / 5`],
  ];

  return (
    <Stack>
      <Group justify="space-between">
        <Button
          component={Link}
          to={user?.role === 'member' ? '/catalog' : '/staff/catalog'}
          variant="subtle"
          color="gray"
          leftSection={<ArrowLeft size={16} />}
        >
          Back
        </Button>
        {isStaff && (
          <Group gap="xs">
            <Button variant="light" leftSection={<Pencil size={16} />} onClick={() => setEditing(true)}>
              Edit book
            </Button>
            <Button leftSection={<Plus size={16} />} loading={addCopy.isPending} onClick={() => addCopy.mutate()}>
              Add copy
            </Button>
          </Group>
        )}
        {user?.role === 'member' && book.availableCopies === 0 && (
          <Button color="brass" loading={reserve.isPending} onClick={() => reserve.mutate(book.bookId)}>
            Reserve
          </Button>
        )}
      </Group>

      <Paper withBorder p="lg">
        <Group align="flex-start" gap="xl">
          <BookCover isbn={book.isbn} title={book.title} size="xl" />
          <Stack flex="1 1 300px">
            <div>
              <Title order={2}>{book.title}</Title>
              <Text c="dimmed">{book.authors}</Text>
            </div>
            <Text size="sm">{book.description}</Text>
            <SimpleGrid cols={{ base: 2, md: 4 }}>
              {details.map(([label, value]) => (
                <div key={label}>
                  <Text size="xs" c="dimmed">
                    {label}
                  </Text>
                  <Text size="sm" fw={600}>
                    {value ?? '—'}
                  </Text>
                </div>
              ))}
            </SimpleGrid>
          </Stack>
        </Group>
      </Paper>

      {/* Copy numbers are only useful at the desk; everyone else just needs the count */}
      {isStaff ? (
        <>
          <Title order={4}>
            Copies ({book.availableCopies} of {book.totalCopies} available)
          </Title>
          <DataTable columns={['Copy', 'Status', 'Action']}>
            {book.copies.map((copy) => (
              <Table.Tr key={copy.copyId}>
                <Table.Td ff="monospace">#{copy.copyId}</Table.Td>
                <Table.Td>
                  <CopyStatusBadge status={copy.status} />
                </Table.Td>
                <Table.Td>
                  {/* Loaned and held copies change through circulation, not by hand */}
                  {(copy.status === 'available' || copy.status === 'lost') && (
                    <Button
                      size="xs"
                      variant="light"
                      color={copy.status === 'lost' ? 'buckram' : 'crimson'}
                      loading={setStatus.isPending && setStatus.variables.copyId === copy.copyId}
                      onClick={() =>
                        setStatus.mutate({
                          copyId: copy.copyId,
                          status: copy.status === 'lost' ? 'available' : 'lost',
                        })
                      }
                    >
                      {copy.status === 'lost' ? 'Mark found' : 'Mark lost'}
                    </Button>
                  )}
                </Table.Td>
              </Table.Tr>
            ))}
          </DataTable>
        </>
      ) : (
        <Text fw={600}>
          {book.availableCopies} of {book.totalCopies} copies available
        </Text>
      )}

      {editing && <EditBookModal book={book} onClose={() => setEditing(false)} />}
    </Stack>
  );
}
