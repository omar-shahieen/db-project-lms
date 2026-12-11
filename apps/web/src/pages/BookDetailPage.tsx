import { useState } from 'react';
import {
  Badge,
  Box,
  Button,
  Divider,
  Grid,
  Group,
  Paper,
  Progress,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { BookCopy, BookDetail } from '@library-lms/shared';
import {
  ArrowLeft,
  BookmarkPlus,
  BookOpen,
  Building2,
  Calendar,
  Globe,
  Hash,
  Layers,
  Star,
} from 'lucide-react';
import { Link, useParams } from 'react-router';
import { BookCover } from '../components/BookCover';
import { EditBookModal } from '../components/EditBookModal';
import { CopyStatusBadge } from '../components/StatusBadges';
import { apiFetch } from '../lib/api';
import { notifyError, notifySuccess } from '../lib/notify';
import { usePolicy } from '../lib/policy';
import { useReserve } from '../lib/use-reserve';
import { useAuth } from '../lib/auth-context';

export function BookDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [editing, setEditing] = useState(false);
  const policy = usePolicy();
  const queryClient = useQueryClient();
  const isStaff = Boolean(user) && user?.role !== 'member';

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

  const reserveMutation = useReserve();

  const book = bookQuery.data;
  if (!book) {
    return <Text>Loading catalog record...</Text>;
  }
  const availabilityRatio =
    book.totalCopies > 0
      ? Math.round((book.availableCopies / book.totalCopies) * 100)
      : 0;

  return (
    <Stack gap="lg">
      <div>
        <Button
          component={Link}
          to={user?.role === 'member' ? '/catalog' : '/staff/catalog'}
          variant="subtle"
          color="gray"
          size="xs"
          leftSection={<ArrowLeft size={14} />}
        >
          Back to Catalog
        </Button>
      </div>

      {/* Showcase Hero Card */}
      <Paper className="lms-card" p={{ base: 'lg', md: 'xl' }}>
        <Grid gap="xl" align="center">
          <Grid.Col span={{ base: 12, sm: 'content' }}>
            <Group justify="center">
              <BookCover
                isbn={book.isbn}
                title={book.title}
                authors={book.authors}
                size="xl"
              />
            </Group>
          </Grid.Col>

          <Grid.Col span={{ base: 12, sm: 'auto' }}>
            <Stack gap="sm">
              <Group justify="space-between" align="flex-start" wrap="wrap">
                <Group gap="xs">
                  <Badge color="buckram" variant="light" size="md">
                    {book.categoryName}
                  </Badge>
                  {book.edition && (
                    <Badge color="gray" variant="outline" size="md">
                      {book.edition}
                    </Badge>
                  )}
                  {book.rating !== null && (
                  <Group
                    gap={4}
                    px={8}
                    py={2}
                    style={{
                      backgroundColor: 'var(--lms-amber-soft)',
                      borderRadius: 6,
                      border: '1px solid var(--lms-amber-border)',
                    }}
                  >
                    <Star size={13} fill="currentColor" style={{ color: 'var(--lms-amber)' }} />
                    <Text size="xs" fw={700} c="brass.8">
                      {book.rating.toFixed(1)} / 5.0
                    </Text>
                  </Group>
                  )}
                </Group>

                {user && user.role !== 'member' && (
                  <Button variant="light" color="buckram" onClick={() => setEditing(true)}>
                    Edit book
                  </Button>
                )}
                {user?.role === 'member' && book.availableCopies === 0 && (
                  <Button
                    color="brass"
                    leftSection={<BookmarkPlus size={16} />}
                    loading={reserveMutation.isPending}
                    onClick={() => reserveMutation.mutate(book.bookId)}
                  >
                    Reserve title
                  </Button>
                )}
              </Group>

              <Title order={2} style={{ fontSize: '1.85rem' }}>
                {book.title}
              </Title>

              <Text size="md" fw={600} c="buckram.7">
                By {book.authors}
              </Text>

              <Text
                size="sm"
                c="dimmed"
                className="lms-prose"
                style={{ lineHeight: 1.65 }}
              >
                {book.description}
              </Text>

              <Divider my="xs" />

              {/* Bibliographic Metadata Strip */}
              <Grid gap="md">
                <Grid.Col span={{ base: 12, xs: 6, md: 3 }}>
                  <Group gap={8} wrap="nowrap">
                    <Hash size={16} style={{ color: 'var(--lms-muted)' }} />
                    <div>
                      <Text size="xs" c="dimmed">
                        ISBN-13
                      </Text>
                      <Text ff="monospace" fw={700} size="sm">
                        {book.isbn}
                      </Text>
                    </div>
                  </Group>
                </Grid.Col>

                <Grid.Col span={{ base: 12, xs: 6, md: 3 }}>
                  <Group gap={8} wrap="nowrap">
                    <Building2 size={16} style={{ color: 'var(--lms-muted)' }} />
                    <div>
                      <Text size="xs" c="dimmed">
                        Publisher
                      </Text>
                      <Text fw={600} size="sm" lineClamp={1}>
                        {book.publisherName}
                      </Text>
                    </div>
                  </Group>
                </Grid.Col>

                <Grid.Col span={{ base: 6, xs: 4, md: 2 }}>
                  <Group gap={8} wrap="nowrap">
                    <Calendar size={16} style={{ color: 'var(--lms-muted)' }} />
                    <div>
                      <Text size="xs" c="dimmed">
                        Published
                      </Text>
                      <Text fw={600} size="sm">
                        {book.publicationYear ?? 'N/A'}
                      </Text>
                    </div>
                  </Group>
                </Grid.Col>

                <Grid.Col span={{ base: 6, xs: 4, md: 2 }}>
                  <Group gap={8} wrap="nowrap">
                    <BookOpen size={16} style={{ color: 'var(--lms-muted)' }} />
                    <div>
                      <Text size="xs" c="dimmed">
                        Length
                      </Text>
                      <Text fw={600} size="sm">
                        {book.pageCount ? `${book.pageCount} pages` : 'N/A'}
                      </Text>
                    </div>
                  </Group>
                </Grid.Col>

                <Grid.Col span={{ base: 12, xs: 4, md: 2 }}>
                  <Group gap={8} wrap="nowrap">
                    <Globe size={16} style={{ color: 'var(--lms-muted)' }} />
                    <div>
                      <Text size="xs" c="dimmed">
                        Language
                      </Text>
                      <Text fw={600} size="sm">
                        {book.language ?? 'N/A'}
                      </Text>
                    </div>
                  </Group>
                </Grid.Col>
              </Grid>

              {/* Availability Progress Bar */}
              <Box
                p="sm"
                mt="xs"
                style={{
                  backgroundColor: 'var(--lms-surface-subtle)',
                  borderRadius: 10,
                  border: '1px solid var(--lms-border)',
                }}
              >
                <Group justify="space-between" mb={6}>
                  <Group gap="xs">
                    <Layers size={15} style={{ color: 'var(--lms-green)' }} />
                    <Text size="xs" fw={700}>
                      Shelf Availability
                    </Text>
                  </Group>
                  <Text size="xs" fw={700}>
                    {book.availableCopies} / {book.totalCopies} Copies Available
                  </Text>
                </Group>
                <Progress
                  value={availabilityRatio}
                  color={book.availableCopies > 0 ? 'buckram' : 'brass'}
                  size="md"
                  radius="xl"
                />
              </Box>
            </Stack>
          </Grid.Col>
        </Grid>
      </Paper>

      {/* Physical Copies Table */}
      <Paper className="lms-card" p={{ base: 'md', sm: 'lg' }}>
        <Group justify="space-between" mb="md" wrap="wrap" gap="xs">
          <div>
            <Title order={4}>Physical Copies</Title>
            <Text size="xs" c="dimmed">
              Current status of each copy.
            </Text>
          </div>
          <Group gap="xs">
            <Badge variant="light" color="buckram">
              {book.copies.length} Copies
            </Badge>
            {isStaff && (
              <Button size="xs" loading={addCopy.isPending} onClick={() => addCopy.mutate()}>
                Add copy
              </Button>
            )}
          </Group>
        </Group>

        <Table.ScrollContainer minWidth={560}>
          <Table striped highlightOnHover verticalSpacing="sm">
            <Table.Thead>
              <Table.Tr>
                {isStaff && <Table.Th>Copy Barcode ID</Table.Th>}
                <Table.Th>Circulation Status</Table.Th>
                <Table.Th>Loan Policy</Table.Th>
                {isStaff && <Table.Th>Action</Table.Th>}
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {book.copies.map((cp) => (
                <Table.Tr key={cp.copyId}>
                  {isStaff && (
                    <Table.Td fw={700} ff="monospace">
                      #{cp.copyId}
                    </Table.Td>
                  )}
                  <Table.Td>
                    <CopyStatusBadge status={cp.status} />
                  </Table.Td>
                  <Table.Td>
                    <Text size="xs" c="dimmed">
                      {policy && `${policy.loanPeriodDays}-day loan · +${policy.renewalPeriodDays} days on renewal`}
                    </Text>
                  </Table.Td>
                  {isStaff && (
                    <Table.Td>
                      {/* Loaned and held copies change through circulation, not by hand */}
                      {(cp.status === 'available' || cp.status === 'lost') && (
                        <Button
                          size="xs"
                          variant="light"
                          color={cp.status === 'lost' ? 'buckram' : 'crimson'}
                          loading={setStatus.isPending && setStatus.variables.copyId === cp.copyId}
                          onClick={() =>
                            setStatus.mutate({
                              copyId: cp.copyId,
                              status: cp.status === 'lost' ? 'available' : 'lost',
                            })
                          }
                        >
                          {cp.status === 'lost' ? 'Mark found' : 'Mark lost'}
                        </Button>
                      )}
                    </Table.Td>
                  )}
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </Paper>
      {editing && <EditBookModal book={book} onClose={() => setEditing(false)} />}
    </Stack>
  );
}
