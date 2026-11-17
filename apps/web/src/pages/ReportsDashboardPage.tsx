import { Grid, Paper, Stack, Table, Text, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../lib/api';
import { useAuth } from '../lib/auth-context';
import { SpineCallNumber } from '../components/StatusBadges';

interface OverdueItem {
  loanId: number;
  shelfLocation: string;
  bookTitle: string;
  memberName: string;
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
  };
  topBooks: {
    bookId: number;
    isbn: string;
    title: string;
    borrowCount: number;
  }[];
  monthlyCategories: {
    month: string;
    categoryName: string;
    totalLoans: number;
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

  return (
    <Stack gap="lg">
      <Title order={2}>
        {isAdmin ? 'Admin Dashboard & Reports' : 'Operational Reports'}
      </Title>

      {isAdmin && dash && (
        <Grid>
          {[
            { label: 'Active Loans', value: dash.summary.activeLoans },
            { label: 'Overdue Loans', value: dash.summary.overdueLoans },
            {
              label: 'Unpaid Fines (EGP)',
              value: dash.summary.unpaidFinesEgp.toFixed(2),
            },
            { label: 'Available Copies', value: dash.summary.availableCopies },
          ].map((stat) => (
            <Grid.Col key={stat.label} span={{ base: 6, md: 3 }}>
              <Paper className="lms-card" p="md" radius="xs">
                <Text size="xs" c="dimmed">
                  {stat.label}
                </Text>
                <Title order={2}>{stat.value}</Title>
              </Paper>
            </Grid.Col>
          ))}
        </Grid>
      )}

      <Paper className="lms-card" p="md" radius="xs">
        <Title order={4} mb="sm">
          Overdue Loans (Live View)
        </Title>
        <Table striped>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Call No.</Table.Th>
              <Table.Th>Book</Table.Th>
              <Table.Th>Member</Table.Th>
              <Table.Th>Due Date</Table.Th>
              <Table.Th>Days Late</Table.Th>
              <Table.Th>Projected Fine</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {(overdueQuery.data ?? []).map((item) => (
              <Table.Tr key={item.loanId}>
                <Table.Td>
                  <SpineCallNumber location={item.shelfLocation} />
                </Table.Td>
                <Table.Td fw={600}>{item.bookTitle}</Table.Td>
                <Table.Td>{item.memberName}</Table.Td>
                <Table.Td ff="monospace">{item.dueDate}</Table.Td>
                <Table.Td c="crimson.6" fw={700}>
                  {item.daysLate} days
                </Table.Td>
                <Table.Td fw={600}>
                  {item.projectedFineEgp.toFixed(2)} EGP
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Paper>

      {isAdmin && dash && (
        <Grid>
          <Grid.Col span={{ base: 12, md: 6 }}>
            <Paper className="lms-card" p="md" radius="xs">
              <Title order={4} mb="sm">
                Top 10 Most Borrowed Books
              </Title>
              <Table>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Title</Table.Th>
                    <Table.Th>Borrows</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {dash.topBooks.map((b) => (
                    <Table.Tr key={b.bookId}>
                      <Table.Td>{b.title}</Table.Td>
                      <Table.Td fw={600}>{b.borrowCount}</Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Paper>
          </Grid.Col>

          <Grid.Col span={{ base: 12, md: 6 }}>
            <Paper className="lms-card" p="md" radius="xs">
              <Title order={4} mb="sm">
                Loans per Category per Month
              </Title>
              <Table>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Month</Table.Th>
                    <Table.Th>Category</Table.Th>
                    <Table.Th>Loans</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {dash.monthlyCategories.map((mc, idx) => (
                    <Table.Tr key={idx}>
                      <Table.Td ff="monospace">{mc.month}</Table.Td>
                      <Table.Td>{mc.categoryName}</Table.Td>
                      <Table.Td fw={600}>{mc.totalLoans}</Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Paper>
          </Grid.Col>
        </Grid>
      )}
    </Stack>
  );
}
