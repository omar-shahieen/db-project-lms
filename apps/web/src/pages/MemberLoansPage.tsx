import {
  Badge,
  Button,
  Grid,
  Group,
  Paper,
  Stack,
  Table,
  Text,
  ThemeIcon,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { FineRecord, LoanRecord } from '@library-lms/shared';
import {
  AlertCircle,
  BookMarked,
  CheckCircle2,
  Coins,
  RotateCw,
} from 'lucide-react';
import { Link } from 'react-router';
import { BookCover } from '../components/BookCover';
import { ApiError, apiFetch } from '../lib/api';
import { usePolicy } from '../lib/policy';

export function MemberLoansPage() {
  const queryClient = useQueryClient();

  const loansQuery = useQuery({
    queryKey: ['loans', 'mine'],
    queryFn: () => apiFetch<LoanRecord[]>('/api/loans'),
  });

  const finesQuery = useQuery({
    queryKey: ['fines', 'mine'],
    queryFn: () => apiFetch<FineRecord[]>('/api/fines'),
  });

  const renewMutation = useMutation({
    mutationFn: (loanId: number) =>
      apiFetch<LoanRecord>(`/api/loans/${loanId}/renew`, { method: 'POST' }),
    onSuccess: (updated) => {
      notifications.show({
        title: 'Loan renewed',
        message: `New due date: ${updated.dueDate}`,
        color: 'buckram',
      });
      queryClient.invalidateQueries({ queryKey: ['loans'] });
    },
    onError: (err) => {
      notifications.show({
        title: 'Renewal denied',
        message: err instanceof ApiError ? err.message : 'Unable to renew loan',
        color: 'crimson',
      });
    },
  });

  const policy = usePolicy();
  const today = new Date().toISOString().slice(0, 10);
  const loans = loansQuery.data ?? [];
  const fines = finesQuery.data ?? [];

  const activeLoansCount = loans.filter((l) => !l.returnDate).length;
  const overdueCount = loans.filter(
    (l) => !l.returnDate && l.dueDate < today,
  ).length;
  const unpaidTotal = fines
    .filter((f) => !f.paid)
    .reduce((s, f) => s + f.amount, 0);

  return (
    <Stack gap="lg">
      <div>
        <Title order={2}>My Loans & Fines</Title>
        <Text size="sm" c="dimmed">
          {policy &&
            `Renewals allowed per loan: ${policy.maxRenewals} (+${policy.renewalPeriodDays} days), if not overdue and no other member has reserved the title.`}
        </Text>
      </div>

      {/* Member KPI Cards */}
      <Grid gap="md">
        <Grid.Col span={{ base: 12, sm: 4 }}>
          <Paper className="lms-kpi-card" p="md">
            <Group justify="space-between">
              <div>
                <Text size="xs" c="dimmed" fw={700} tt="uppercase">
                  Active Loans
                </Text>
                <Title order={3} mt={2}>
                  {activeLoansCount} / {policy?.maxActiveLoans ?? '…'} Limit
                </Title>
              </div>
              <ThemeIcon size={38} radius="md" variant="light" color="buckram">
                <BookMarked size={20} />
              </ThemeIcon>
            </Group>
          </Paper>
        </Grid.Col>
        <Grid.Col span={{ base: 12, sm: 4 }}>
          <Paper className="lms-kpi-card" p="md">
            <Group justify="space-between">
              <div>
                <Text size="xs" c="dimmed" fw={700} tt="uppercase">
                  Overdue Items
                </Text>
                <Title
                  order={3}
                  mt={2}
                  c={overdueCount > 0 ? 'crimson.6' : undefined}
                >
                  {overdueCount}
                </Title>
              </div>
              <ThemeIcon size={38} radius="md" variant="light" color="crimson">
                <AlertCircle size={20} />
              </ThemeIcon>
            </Group>
          </Paper>
        </Grid.Col>
        <Grid.Col span={{ base: 12, sm: 4 }}>
          <Paper className="lms-kpi-card" p="md">
            <Group justify="space-between">
              <div>
                <Text size="xs" c="dimmed" fw={700} tt="uppercase">
                  Unpaid Fines Balance
                </Text>
                <Title order={3} mt={2}>
                  {unpaidTotal.toFixed(2)} EGP
                </Title>
              </div>
              <ThemeIcon size={38} radius="md" variant="light" color="brass">
                <Coins size={20} />
              </ThemeIcon>
            </Group>
          </Paper>
        </Grid.Col>
      </Grid>

      <Paper className="lms-card" p={{ base: 'sm', sm: 'lg' }}>
        <Group justify="space-between" mb="md">
          <Title order={4}>Loan History</Title>
          <Badge variant="light" color="buckram">
            {loans.length} Total Loans
          </Badge>
        </Group>

        <Table.ScrollContainer minWidth={660}>
          <Table striped highlightOnHover verticalSpacing="sm">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Book</Table.Th>
              <Table.Th>Loaned</Table.Th>
              <Table.Th>Due Date</Table.Th>
              <Table.Th>Status</Table.Th>
              <Table.Th>Action</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {loans.map((loan) => {
              const isReturned = Boolean(loan.returnDate);
              const isOverdue = !isReturned && loan.dueDate < today;
              return (
                <Table.Tr key={loan.loanId}>
                  <Table.Td>
                    <Group gap="sm" wrap="nowrap">
                      <BookCover
                        isbn={loan.isbn}
                        title={loan.bookTitle}
                        size="xs"
                      />
                      <div>
                        <Text
                          component={Link}
                          to={`/books/${loan.bookId}`}
                          fw={600}
                          size="sm"
                          style={{
                            color: 'var(--lms-ink)',
                            textDecoration: 'none',
                          }}
                        >
                          {loan.bookTitle}
                        </Text>
                        <Text size="xs" c="dimmed" ff="monospace">
                          {loan.isbn}
                        </Text>
                      </div>
                    </Group>
                  </Table.Td>
                  <Table.Td>
                    <Text ff="monospace" size="xs">
                      {loan.loanDate}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Text
                      ff="monospace"
                      size="xs"
                      fw={isOverdue ? 700 : 500}
                      c={isOverdue ? 'crimson.6' : undefined}
                    >
                      {loan.dueDate}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    {isReturned ? (
                      <Badge color="gray" variant="light">
                        Returned {loan.returnDate}
                      </Badge>
                    ) : isOverdue ? (
                      <Badge color="crimson" variant="filled">
                        OVERDUE
                      </Badge>
                    ) : (
                      <Badge color="buckram" variant="light">
                        Active
                      </Badge>
                    )}
                  </Table.Td>
                  <Table.Td>
                    {!isReturned && (
                      <Button
                        size="xs"
                        variant="light"
                        color="buckram"
                        leftSection={<RotateCw size={13} />}
                        disabled={loan.renewalCount >= (policy?.maxRenewals ?? 0) || isOverdue}
                        loading={renewMutation.isPending}
                        onClick={() => renewMutation.mutate(loan.loanId)}
                      >
                        {policy && loan.renewalCount >= policy.maxRenewals ? 'Renewed' : 'Renew loan'}
                      </Button>
                    )}
                  </Table.Td>
                </Table.Tr>
              );
            })}
          </Table.Tbody>
        </Table>
        </Table.ScrollContainer>
      </Paper>

      <Paper className="lms-card" p={{ base: 'sm', sm: 'lg' }}>
        <Group justify="space-between" mb="md" wrap="wrap" gap="xs">
          <Title order={4}>Fines & Assessments</Title>
          <Group gap={6}>
            <CheckCircle2 size={15} style={{ color: 'var(--lms-green)' }} />
            <Text size="xs" c="dimmed">
              {policy && `${policy.finePerDayEgp.toFixed(2)} EGP/day late fee · ${policy.fineCapEgp.toFixed(2)} EGP maximum cap`}
            </Text>
          </Group>
        </Group>

        <Table.ScrollContainer minWidth={540}>
          <Table highlightOnHover verticalSpacing="sm">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Book</Table.Th>
              <Table.Th>Due Date</Table.Th>
              <Table.Th>Returned</Table.Th>
              <Table.Th>Amount (EGP)</Table.Th>
              <Table.Th>Status</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {fines.map((fine) => (
              <Table.Tr key={fine.fineId}>
                <Table.Td fw={600}>{fine.bookTitle}</Table.Td>
                <Table.Td ff="monospace">{fine.dueDate}</Table.Td>
                <Table.Td ff="monospace">{fine.returnDate ?? '—'}</Table.Td>
                <Table.Td fw={700}>{fine.amount.toFixed(2)} EGP</Table.Td>
                <Table.Td>
                  <Badge
                    color={fine.paid ? 'buckram' : 'crimson'}
                    variant="light"
                  >
                    {fine.paid ? 'Paid' : 'Unpaid'}
                  </Badge>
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
