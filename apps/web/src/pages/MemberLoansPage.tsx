import { Badge, Button, SimpleGrid, Stack, Table, Text, Title } from '@mantine/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { FineRecord, LoanRecord } from '@library-lms/shared';
import dayjs from 'dayjs';
import { Link } from 'react-router';
import { DataTable, PageHeader, Stat } from '../components/ui';
import { apiFetch } from '../lib/api';
import { notifyError, notifySuccess } from '../lib/notify';
import { usePolicy } from '../lib/policy';

export function MemberLoansPage() {
  const queryClient = useQueryClient();
  const policy = usePolicy();

  const loansQuery = useQuery({
    queryKey: ['loans', 'mine'],
    queryFn: () => apiFetch<LoanRecord[]>('/api/loans'),
  });
  const finesQuery = useQuery({
    queryKey: ['fines', 'mine'],
    queryFn: () => apiFetch<FineRecord[]>('/api/fines'),
  });

  const renew = useMutation({
    mutationFn: (loanId: number) =>
      apiFetch<LoanRecord>(`/api/loans/${loanId}/renew`, { method: 'POST' }),
    onSuccess: (loan) => {
      notifySuccess(`Loan renewed. New due date: ${loan.dueDate}`);
      queryClient.invalidateQueries({ queryKey: ['loans'] });
    },
    onError: notifyError,
  });

  const today = dayjs().format('YYYY-MM-DD');
  const loans = loansQuery.data ?? [];
  const fines = finesQuery.data ?? [];
  const active = loans.filter((l) => !l.returnDate);
  const overdueCount = active.filter((l) => l.dueDate < today).length;
  const unpaidTotal = fines.filter((f) => !f.paid).reduce((sum, f) => sum + f.amount, 0);

  return (
    <Stack>
      <PageHeader title="My Loans" />

      <SimpleGrid cols={{ base: 1, xs: 3 }}>
        <Stat label="Active loans" value={`${active.length} / ${policy?.maxActiveLoans ?? '…'}`} />
        <Stat label="Overdue" value={overdueCount} color={overdueCount ? 'crimson' : undefined} />
        <Stat label="Unpaid fines" value={`${unpaidTotal.toFixed(2)} EGP`} />
      </SimpleGrid>

      <DataTable columns={['Book', 'Loaned', 'Due', 'Status', 'Action']}>
        {loans.map((loan) => {
          const overdue = !loan.returnDate && loan.dueDate < today;
          const renewalsUsed = Boolean(policy && loan.renewalCount >= policy.maxRenewals);
          return (
            <Table.Tr key={loan.loanId}>
              <Table.Td>
                <Text component={Link} to={`/books/${loan.bookId}`} size="sm" fw={600} c="inherit">
                  {loan.bookTitle}
                </Text>
              </Table.Td>
              <Table.Td>{loan.loanDate}</Table.Td>
              <Table.Td>{loan.dueDate}</Table.Td>
              <Table.Td>
                {loan.returnDate ? (
                  <Badge color="gray" variant="light">
                    Returned {loan.returnDate}
                  </Badge>
                ) : (
                  <Badge color={overdue ? 'crimson' : 'buckram'} variant="light">
                    {overdue ? 'Overdue' : 'Active'}
                  </Badge>
                )}
              </Table.Td>
              <Table.Td>
                {!loan.returnDate && (
                  <Button
                    size="xs"
                    variant="light"
                    disabled={renewalsUsed || overdue}
                    loading={renew.isPending}
                    onClick={() => renew.mutate(loan.loanId)}
                  >
                    {renewalsUsed ? 'Renewed' : 'Renew loan'}
                  </Button>
                )}
              </Table.Td>
            </Table.Tr>
          );
        })}
      </DataTable>

      <Title order={4}>Fines</Title>
      <DataTable columns={['Book', 'Due', 'Returned', 'Amount', 'Status']}>
        {fines.map((fine) => (
          <Table.Tr key={fine.fineId}>
            <Table.Td>{fine.bookTitle}</Table.Td>
            <Table.Td>{fine.dueDate}</Table.Td>
            <Table.Td>{fine.returnDate ?? '—'}</Table.Td>
            <Table.Td>{fine.amount.toFixed(2)} EGP</Table.Td>
            <Table.Td>
              <Badge color={fine.paid ? 'buckram' : 'crimson'} variant="light">
                {fine.paid ? 'Paid' : 'Unpaid'}
              </Badge>
            </Table.Td>
          </Table.Tr>
        ))}
      </DataTable>
    </Stack>
  );
}
