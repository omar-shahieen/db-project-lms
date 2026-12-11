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
import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { BookDetail } from '@library-lms/shared';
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
import { BookCover, getBookRichMeta } from '../components/BookCover';
import { CopyStatusBadge, SpineCallNumber } from '../components/StatusBadges';
import { ApiError, apiFetch } from '../lib/api';
import { useAuth } from '../lib/auth-context';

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

  const rich = getBookRichMeta(book.isbn, book.title);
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
                  <Badge color="gray" variant="outline" size="md">
                    {rich.edition}
                  </Badge>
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
                      {rich.rating.toFixed(1)} / 5.0
                    </Text>
                  </Group>
                </Group>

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
                {rich.synopsis}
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
                        {rich.pages} pages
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
                        {rich.language}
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
            <Title order={4}>Physical Copies & Shelf Locations</Title>
            <Text size="xs" c="dimmed">
              Real-time status tracked per barcode copy in the Alexandria
              stacks.
            </Text>
          </div>
          <Badge variant="light" color="buckram">
            {book.copies.length} Total Barcoded Copies
          </Badge>
        </Group>

        <Table.ScrollContainer minWidth={560}>
          <Table striped highlightOnHover verticalSpacing="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Copy Barcode ID</Table.Th>
                <Table.Th>Shelf Call Number</Table.Th>
                <Table.Th>Circulation Status</Table.Th>
                <Table.Th>Loan Policy</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {book.copies.map((cp) => (
                <Table.Tr key={cp.copyId}>
                  <Table.Td fw={700} ff="monospace">
                    #{cp.copyId}
                  </Table.Td>
                  <Table.Td>
                    <SpineCallNumber location={cp.shelfLocation} />
                  </Table.Td>
                  <Table.Td>
                    <CopyStatusBadge status={cp.status} />
                  </Table.Td>
                  <Table.Td>
                    <Text size="xs" c="dimmed">
                      14-Day Standard Loan · +14d Renewal Eligible
                    </Text>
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
