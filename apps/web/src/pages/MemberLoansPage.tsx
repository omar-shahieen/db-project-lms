import {
  Badge,
  Button,
  Paper,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { FineRecord, LoanRecord } from '@library-lms/shared';
import { apiFetch, ApiError } from '../lib/api';
import { SpineCallNumber } from '../components/StatusBadges';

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

  const today = new Date().toISOString().slice(0, 10);

  return (
    <Stack gap="lg">
      <div>
        <Title order={2}>My Loans & Fines</Title>
        <Text size="sm" c="dimmed">
          Each loan may be renewed once for +14 days if it is not overdue and no
          other member has reserved the title.
        </Text>
      </div>

      <Paper className="lms-card" p="md" radius="xs">
        <Title order={4} mb="sm">
          Loan History
        </Title>
        <Table striped>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Call No.</Table.Th>
              <Table.Th>Book</Table.Th>
              <Table.Th>Loaned</Table.Th>
              <Table.Th>Due Date</Table.Th>
              <Table.Th>Status</Table.Th>
              <Table.Th>Action</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {(loansQuery.data ?? []).map((loan) => {
              const isReturned = Boolean(loan.returnDate);
              const isOverdue = !isReturned && loan.dueDate < today;
              return (
                <Table.Tr key={loan.loanId}>
                  <Table.Td>
                    <SpineCallNumber location={loan.shelfLocation} />
                  </Table.Td>
                  <Table.Td>
                    <Text fw={600} size="sm">
                      {loan.bookTitle}
                    </Text>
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
                      <Badge color="gray" variant="outline" radius="xs">
                        Returned {loan.returnDate}
                      </Badge>
                    ) : isOverdue ? (
                      <Badge color="crimson" variant="filled" radius="xs">
                        OVERDUE
                      </Badge>
                    ) : (
                      <Badge color="buckram" variant="outline" radius="xs">
                        Active
                      </Badge>
                    )}
                  </Table.Td>
                  <Table.Td>
                    {!isReturned && (
                      <Button
                        size="xs"
                        variant="outline"
                        color="buckram"
                        disabled={loan.renewalCount >= 1 || isOverdue}
                        loading={renewMutation.isPending}
                        onClick={() => renewMutation.mutate(loan.loanId)}
                      >
                        {loan.renewalCount >= 1 ? 'Renewed' : 'Renew loan'}
                      </Button>
                    )}
                  </Table.Td>
                </Table.Tr>
              );
            })}
          </Table.Tbody>
        </Table>
      </Paper>

      <Paper className="lms-card" p="md" radius="xs">
        <Title order={4} mb="sm">
          Fines
        </Title>
        <Table>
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
            {(finesQuery.data ?? []).map((fine) => (
              <Table.Tr key={fine.fineId}>
                <Table.Td>{fine.bookTitle}</Table.Td>
                <Table.Td ff="monospace">{fine.dueDate}</Table.Td>
                <Table.Td ff="monospace">{fine.returnDate ?? '—'}</Table.Td>
                <Table.Td fw={600}>{fine.amount.toFixed(2)} EGP</Table.Td>
                <Table.Td>
                  <Badge
                    color={fine.paid ? 'buckram' : 'crimson'}
                    variant="outline"
                    radius="xs"
                  >
                    {fine.paid ? 'Paid' : 'Unpaid'}
                  </Badge>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Paper>
    </Stack>
  );
}
