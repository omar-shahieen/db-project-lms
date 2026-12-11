import { SimpleGrid, Stack, Table, Text, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { DataTable, PageHeader, Stat } from '../components/ui';
import { apiFetch } from '../lib/api';
import { useAuth } from '../lib/auth-context';

interface OverdueItem {
  loanId: number;
  bookTitle: string;
  memberName: string;
  memberEmail: string | null;
  dueDate: string;
  daysLate: number;
  projectedFineEgp: number;
}

interface DashboardData {
  summary: {
    activeLoans: number;
    overdueLoans: number;
    unpaidFinesEgp: number;
    paidFinesEgp: number;
    totalBooks: number;
    availableCopies: number;
    totalCopies: number;
    reservedCopies: number;
    lostCopies: number;
  };
  topBooks: { bookId: number; title: string; borrowCount: number }[];
  monthlyCategories: { month: string; categoryName: string; totalLoans: number }[];
  unpaidFinesByMember: {
    memberId: number;
    memberName: string;
    email: string | null;
    unpaidFineCount: number;
    totalUnpaidEgp: number;
  }[];
}

export function ReportsDashboardPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const overdueQuery = useQuery({
    queryKey: ['reports', 'overdue'],
    queryFn: () => apiFetch<OverdueItem[]>('/api/reports/overdue'),
  });
  const dashboardQuery = useQuery({
    queryKey: ['reports', 'dashboard'],
    enabled: isAdmin,
    queryFn: () => apiFetch<DashboardData>('/api/reports/dashboard'),
  });

  const dash = dashboardQuery.data;
  const overdue = overdueQuery.data ?? [];
  const projected = overdue.reduce((sum, item) => sum + item.projectedFineEgp, 0);

  return (
    <Stack>
      <PageHeader title={isAdmin ? 'Dashboard' : 'Reports'} />

      {dash && (
        <SimpleGrid cols={{ base: 2, md: 3 }}>
          <Stat label="Active loans" value={dash.summary.activeLoans} />
          <Stat label="Overdue loans" value={dash.summary.overdueLoans} color="crimson" />
          <Stat
            label={`Available copies (${dash.summary.totalBooks} titles)`}
            value={`${dash.summary.availableCopies} / ${dash.summary.totalCopies}`}
          />
          <Stat label="Unpaid fines" value={`${dash.summary.unpaidFinesEgp.toFixed(2)} EGP`} />
          <Stat label="Collected fines" value={`${dash.summary.paidFinesEgp.toFixed(2)} EGP`} />
          <Stat
            label="Reserved / lost copies"
            value={`${dash.summary.reservedCopies} / ${dash.summary.lostCopies}`}
          />
        </SimpleGrid>
      )}

      <Title order={4}>
        Overdue ({overdue.length}) · {projected.toFixed(2)} EGP projected
      </Title>
      <DataTable columns={['Book', 'Member', 'Due', 'Days late', 'Fine']}>
        {overdue.map((item) => (
          <Table.Tr key={item.loanId}>
            <Table.Td fw={600}>{item.bookTitle}</Table.Td>
            <Table.Td>
              <Text size="sm">{item.memberName}</Text>
              <Text size="xs" c="dimmed">
                {item.memberEmail}
              </Text>
            </Table.Td>
            <Table.Td>{item.dueDate}</Table.Td>
            <Table.Td>{item.daysLate}</Table.Td>
            <Table.Td>{item.projectedFineEgp.toFixed(2)} EGP</Table.Td>
          </Table.Tr>
        ))}
      </DataTable>

      {dash && (
        <SimpleGrid cols={{ base: 1, lg: 2 }}>
          <Stack>
            <Title order={4}>Most borrowed</Title>
            <DataTable columns={['Title', 'Borrows']}>
              {dash.topBooks.map((book) => (
                <Table.Tr key={book.bookId}>
                  <Table.Td>
                    <Text component={Link} to={`/books/${book.bookId}`} size="sm" c="inherit">
                      {book.title}
                    </Text>
                  </Table.Td>
                  <Table.Td>{book.borrowCount}</Table.Td>
                </Table.Tr>
              ))}
            </DataTable>

            <Title order={4}>Unpaid fines by member</Title>
            <DataTable columns={['Member', 'Fines', 'Balance']}>
              {dash.unpaidFinesByMember.map((m) => (
                <Table.Tr key={m.memberId}>
                  <Table.Td>
                    <Text size="sm">{m.memberName}</Text>
                    <Text size="xs" c="dimmed">
                      {m.email}
                    </Text>
                  </Table.Td>
                  <Table.Td>{m.unpaidFineCount}</Table.Td>
                  <Table.Td>{m.totalUnpaidEgp.toFixed(2)} EGP</Table.Td>
                </Table.Tr>
              ))}
            </DataTable>
          </Stack>

          <Stack>
            <Title order={4}>Loans by category and month</Title>
            <DataTable columns={['Month', 'Category', 'Loans']}>
              {dash.monthlyCategories.map((row) => (
                <Table.Tr key={`${row.month}-${row.categoryName}`}>
                  <Table.Td>{row.month}</Table.Td>
                  <Table.Td>{row.categoryName}</Table.Td>
                  <Table.Td>{row.totalLoans}</Table.Td>
                </Table.Tr>
              ))}
            </DataTable>
          </Stack>
        </SimpleGrid>
      )}
    </Stack>
  );
}
