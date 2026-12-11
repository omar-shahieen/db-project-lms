import {
  Avatar,
  Badge,
  Box,
  Button,
  Divider,
  Grid,
  Group,
  Paper,
  Progress,
  RingProgress,
  Stack,
  Table,
  Text,
  ThemeIcon,
  Title,
} from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowUpRight,
  Award,
  BarChart3,
  BookCheck,
  Calendar,
  CheckCircle2,
  Clock,
  Coins,
  Layers,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import { Link } from 'react-router';
import { BookCover } from '../components/BookCover';
import { apiFetch } from '../lib/api';
import { usePolicy } from '../lib/policy';
import { useAuth } from '../lib/auth-context';

interface OverdueItem {
  loanId: number;
  copyId: number;
  bookId: number;
  bookTitle: string;
  isbn: string;
  memberId: number;
  memberName: string;
  memberEmail: string;
  loanDate: string;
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
  unpaidFinesByMember?: {
    memberId: number;
    memberName: string;
    email: string;
    unpaidFineCount: number;
    totalUnpaidEgp: number;
  }[];
}

const CATEGORY_COLORS: Record<string, string> = {
  'Computer Science': 'buckram',
  'Software Engineering': 'royal',
  'Classic Literature': 'brass',
  'History & Civilization': 'teal',
  Philosophy: 'grape',
  Mathematics: 'indigo',
};

export function ReportsDashboardPage() {
  const { user } = useAuth();
  const policy = usePolicy();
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
  const overdueItems = overdueQuery.data ?? [];

  const handleRefresh = () => {
    overdueQuery.refetch();
    if (isAdmin) dashboardQuery.refetch();
  };

  // Derived analytics metrics for visual charts
  const totalCopies = dash?.summary.totalCopies ?? 0;
  const availabilityPct =
    dash && totalCopies > 0
      ? Math.round((dash.summary.availableCopies / totalCopies) * 100)
      : 0;
  const activeLoanPct =
    dash && totalCopies > 0
      ? Math.round((dash.summary.activeLoans / totalCopies) * 100)
      : 0;
  const onTimeActiveLoans = dash
    ? Math.max(0, dash.summary.activeLoans - dash.summary.overdueLoans)
    : 0;
  const complianceRate =
    dash && dash.summary.activeLoans > 0
      ? Math.round((onTimeActiveLoans / dash.summary.activeLoans) * 100)
      : 100;

  const totalFinesGenerated = dash
    ? dash.summary.unpaidFinesEgp + dash.summary.paidFinesEgp
    : 0;
  const collectionRatePct =
    totalFinesGenerated > 0 && dash
      ? Math.round((dash.summary.paidFinesEgp / totalFinesGenerated) * 100)
      : 0;

  const maxBorrows =
    dash && dash.topBooks.length > 0
      ? Math.max(...dash.topBooks.map((b) => b.borrowCount), 1)
      : 1;

  const maxMonthlyCatLoans =
    dash && dash.monthlyCategories.length > 0
      ? Math.max(...dash.monthlyCategories.map((m) => m.totalLoans), 1)
      : 1;

  const totalProjectedOverdueEgp = overdueItems.reduce(
    (acc, item) => acc + item.projectedFineEgp,
    0,
  );

  return (
    <Stack gap="lg">
      {/* Clean Header */}
      <Group justify="space-between" align="flex-end" wrap="wrap" gap="md">
        <div>
          <Title order={2}>
            {isAdmin
              ? 'Executive Dashboard & Analytics'
              : 'Operational Circulation Reports'}
          </Title>
          <Text size="sm" c="dimmed">
            Live circulation health, collection utilization, overdue risk
            exposure, and category performance metrics.
          </Text>
        </div>

        <Group gap="sm">
          <Button
            variant="light"
            color="gray"
            size="xs"
            leftSection={<RefreshCw size={14} />}
            loading={overdueQuery.isFetching || dashboardQuery.isFetching}
            onClick={handleRefresh}
          >
            Refresh
          </Button>
          <Button
            component={Link}
            to="/staff/desk"
            color="buckram"
            size="xs"
            rightSection={<ArrowUpRight size={14} />}
          >
            Circulation Desk
          </Button>
        </Group>
      </Group>

      {/* Executive KPI Cards */}
      {isAdmin && dash && (
        <>
          <Grid gap="md">
            <Grid.Col span={{ base: 12, sm: 6, lg: 3 }}>
              <Paper className="lms-kpi-card" p="lg" h="100%">
                <Group justify="space-between" align="flex-start" mb="sm">
                  <div>
                    <Text
                      size="xs"
                      fw={700}
                      tt="uppercase"
                      c="dimmed"
                      style={{ letterSpacing: '0.05em' }}
                    >
                      Active Loans
                    </Text>
                    <Title order={2} mt={4} style={{ fontSize: '2rem' }}>
                      {dash.summary.activeLoans}
                    </Title>
                  </div>
                  <ThemeIcon
                    size={44}
                    radius="md"
                    variant="light"
                    color="royal"
                  >
                    <BookCheck size={22} />
                  </ThemeIcon>
                </Group>
                <Group justify="space-between" mt="xs">
                  <Badge variant="light" color="buckram" size="xs">
                    {onTimeActiveLoans} On Schedule
                  </Badge>
                  <Text size="xs" c="dimmed" fw={600}>
                    {complianceRate}% On-Time
                  </Text>
                </Group>
                <Progress
                  value={complianceRate}
                  color="royal"
                  size="sm"
                  radius="xl"
                  mt={8}
                />
              </Paper>
            </Grid.Col>

            <Grid.Col span={{ base: 12, sm: 6, lg: 3 }}>
              <Paper className="lms-kpi-card" p="lg" h="100%">
                <Group justify="space-between" align="flex-start" mb="sm">
                  <div>
                    <Text
                      size="xs"
                      fw={700}
                      tt="uppercase"
                      c="dimmed"
                      style={{ letterSpacing: '0.05em' }}
                    >
                      Overdue Loans
                    </Text>
                    <Title
                      order={2}
                      mt={4}
                      c={dash.summary.overdueLoans > 0 ? 'crimson.6' : undefined}
                      style={{ fontSize: '2rem' }}
                    >
                      {dash.summary.overdueLoans}
                    </Title>
                  </div>
                  <ThemeIcon
                    size={44}
                    radius="md"
                    variant="light"
                    color="crimson"
                  >
                    <AlertTriangle size={22} />
                  </ThemeIcon>
                </Group>
                <Group justify="space-between" mt="xs">
                  <Badge variant="light" color="crimson" size="xs">
                    +{totalProjectedOverdueEgp.toFixed(0)} EGP Accruing
                  </Badge>
                  <Text size="xs" c="dimmed" fw={600}>
                    {policy && `${policy.finePerDayEgp} EGP / day`}
                  </Text>
                </Group>
                <Progress
                  value={
                    dash.summary.activeLoans > 0
                      ? (dash.summary.overdueLoans / dash.summary.activeLoans) *
                        100
                      : 0
                  }
                  color="crimson"
                  size="sm"
                  radius="xl"
                  mt={8}
                />
              </Paper>
            </Grid.Col>

            <Grid.Col span={{ base: 12, sm: 6, lg: 3 }}>
              <Paper className="lms-kpi-card" p="lg" h="100%">
                <Group justify="space-between" align="flex-start" mb="sm">
                  <div>
                    <Text
                      size="xs"
                      fw={700}
                      tt="uppercase"
                      c="dimmed"
                      style={{ letterSpacing: '0.05em' }}
                    >
                      Unpaid Fines (EGP)
                    </Text>
                    <Title order={2} mt={4} style={{ fontSize: '2rem' }}>
                      {dash.summary.unpaidFinesEgp.toFixed(2)}
                    </Title>
                  </div>
                  <ThemeIcon
                    size={44}
                    radius="md"
                    variant="light"
                    color="brass"
                  >
                    <Coins size={22} />
                  </ThemeIcon>
                </Group>
                <Group justify="space-between" mt="xs">
                  <Badge variant="light" color="buckram" size="xs">
                    {dash.summary.paidFinesEgp.toFixed(2)} EGP Settled
                  </Badge>
                  <Text size="xs" c="dimmed" fw={600}>
                    {collectionRatePct}% Collected
                  </Text>
                </Group>
                <Progress
                  value={collectionRatePct}
                  color="brass"
                  size="sm"
                  radius="xl"
                  mt={8}
                />
              </Paper>
            </Grid.Col>

            <Grid.Col span={{ base: 12, sm: 6, lg: 3 }}>
              <Paper className="lms-kpi-card" p="lg" h="100%">
                <Group justify="space-between" align="flex-start" mb="sm">
                  <div>
                    <Text
                      size="xs"
                      fw={700}
                      tt="uppercase"
                      c="dimmed"
                      style={{ letterSpacing: '0.05em' }}
                    >
                      Available Copies
                    </Text>
                    <Title order={2} mt={4} style={{ fontSize: '2rem' }}>
                      {dash.summary.availableCopies}
                    </Title>
                  </div>
                  <ThemeIcon
                    size={44}
                    radius="md"
                    variant="light"
                    color="buckram"
                  >
                    <Layers size={22} />
                  </ThemeIcon>
                </Group>
                <Group justify="space-between" mt="xs">
                  <Badge variant="light" color="buckram" size="xs">
                    {dash.summary.totalBooks} Active Titles
                  </Badge>
                  <Text size="xs" c="dimmed" fw={600}>
                    {availabilityPct}% Shelf Ready
                  </Text>
                </Group>
                <Progress
                  value={availabilityPct}
                  color="buckram"
                  size="sm"
                  radius="xl"
                  mt={8}
                />
              </Paper>
            </Grid.Col>
          </Grid>

          {/* Visual Analytics & Telemetry Row */}
          <Grid gap="md">
            <Grid.Col span={{ base: 12, md: 4 }}>
              <Paper className="lms-card" p="lg" h="100%">
                <Group justify="space-between" mb="xs">
                  <div>
                    <Title order={4}>Collection Utilization</Title>
                    <Text size="xs" c="dimmed">
                      Physical copy allocation across shelves & patrons
                    </Text>
                  </div>
                  <Badge variant="light" color="buckram">
                    Live Stack Ratio
                  </Badge>
                </Group>

                <Group justify="center" my="md">
                  <RingProgress
                    size={165}
                    thickness={16}
                    roundCaps
                    label={
                      <Stack gap={0} align="center">
                        <Text fw={800} size="lg">
                          {dash.summary.totalBooks}
                        </Text>
                        <Text size="xs" c="dimmed">
                          Catalog Titles
                        </Text>
                      </Stack>
                    }
                    sections={[
                      {
                        value: availabilityPct,
                        color: 'buckram.6',
                        tooltip: `Available on Shelf (${dash.summary.availableCopies})`,
                      },
                      {
                        value: activeLoanPct,
                        color: 'royal.6',
                        tooltip: `Checked Out (${dash.summary.activeLoans})`,
                      },
                      {
                        value: Math.max(
                          0,
                          100 - availabilityPct - activeLoanPct,
                        ),
                        color: 'brass.5',
                        tooltip: 'Reserved / Lost',
                      },
                    ]}
                  />
                </Group>

                <Stack gap={6}>
                  <Group justify="space-between">
                    <Group gap={6}>
                      <Box
                        w={10}
                        h={10}
                        style={{
                          borderRadius: 99,
                          backgroundColor: 'var(--lms-green)',
                        }}
                      />
                      <Text size="xs" fw={600}>
                        Available on Shelf
                      </Text>
                    </Group>
                    <Text size="xs" fw={700}>
                      {dash.summary.availableCopies} copies
                    </Text>
                  </Group>
                  <Group justify="space-between">
                    <Group gap={6}>
                      <Box
                        w={10}
                        h={10}
                        style={{
                          borderRadius: 99,
                          backgroundColor: 'var(--lms-royal)',
                        }}
                      />
                      <Text size="xs" fw={600}>
                        Currently Checked Out
                      </Text>
                    </Group>
                    <Text size="xs" fw={700}>
                      {dash.summary.activeLoans} copies
                    </Text>
                  </Group>
                  <Group justify="space-between">
                    <Group gap={6}>
                      <Box
                        w={10}
                        h={10}
                        style={{
                          borderRadius: 99,
                          backgroundColor: 'var(--lms-amber)',
                        }}
                      />
                      <Text size="xs" fw={600}>
                        Held on Reserve / Lost
                      </Text>
                    </Group>
                    <Text size="xs" fw={700}>
                      {dash.summary.reservedCopies + dash.summary.lostCopies} copies
                    </Text>
                  </Group>
                </Stack>
              </Paper>
            </Grid.Col>

            <Grid.Col span={{ base: 12, md: 8 }}>
              <Paper className="lms-card" p="lg" h="100%">
                <Group justify="space-between" mb="md">
                  <div>
                    <Group gap="xs">
                      <BarChart3 size={18} style={{ color: 'var(--lms-green)' }} />
                      <Title order={4}>Loans per Category per Month</Title>
                    </Group>
                    <Text size="xs" c="dimmed">
                      Historical circulation velocity segmented by subject
                      classification
                    </Text>
                  </div>
                  <Badge variant="outline" color="buckram">
                    {dash.monthlyCategories.reduce(
                      (s, c) => s + c.totalLoans,
                      0,
                    )}{' '}
                    Total Recorded Loans
                  </Badge>
                </Group>

                <Table.ScrollContainer minWidth={460}>
                  <Table verticalSpacing="xs">
                    <Table.Thead>
                      <Table.Tr>
                        <Table.Th>Month</Table.Th>
                        <Table.Th>Category</Table.Th>
                        <Table.Th w="38%">Volume Share</Table.Th>
                        <Table.Th ta="right">Loans</Table.Th>
                      </Table.Tr>
                    </Table.Thead>
                    <Table.Tbody>
                      {dash.monthlyCategories.map((mc, idx) => {
                        const pct = Math.round(
                          (mc.totalLoans / maxMonthlyCatLoans) * 100,
                        );
                        const color =
                          CATEGORY_COLORS[mc.categoryName] ?? 'buckram';
                        return (
                          <Table.Tr key={idx}>
                            <Table.Td>
                              <Group gap={6} wrap="nowrap">
                                <Calendar size={13} style={{ color: 'var(--lms-muted)' }} />
                                <Text ff="monospace" size="xs" fw={600}>
                                  {mc.month}
                                </Text>
                              </Group>
                            </Table.Td>
                            <Table.Td>
                              <Badge variant="light" color={color} size="sm">
                                {mc.categoryName}
                              </Badge>
                            </Table.Td>
                            <Table.Td>
                              <Progress
                                value={pct}
                                color={color}
                                size="md"
                                radius="xl"
                              />
                            </Table.Td>
                            <Table.Td ta="right" fw={700}>
                              {mc.totalLoans}
                            </Table.Td>
                          </Table.Tr>
                        );
                      })}
                    </Table.Tbody>
                  </Table>
                </Table.ScrollContainer>
              </Paper>
            </Grid.Col>
          </Grid>
        </>
      )}

      {/* Overdue Loans Live Watchlist */}
      <Paper className="lms-card" p="lg">
        <Group justify="space-between" mb="md" wrap="wrap">
          <div>
            <Group gap="xs">
              <Clock size={18} style={{ color: 'var(--lms-crimson)' }} />
              <Title order={4}>Overdue Loans (Live View)</Title>
              <Badge color="crimson" variant="light">
                {overdueItems.length} Overdue Now
              </Badge>
            </Group>
            <Text size="xs" c="dimmed">
              Queried directly from PostgreSQL view <code>overdue_loans</code> ·
              {policy && `Accruing ${policy.finePerDayEgp.toFixed(2)} EGP/day up to ${policy.fineCapEgp.toFixed(2)} EGP cap.`}
            </Text>
          </div>

          <Paper
            px="md"
            py={6}
            style={{
              backgroundColor: 'var(--lms-crimson-soft)',
              border: '1px solid var(--lms-crimson-border)',
              borderRadius: 10,
            }}
          >
            <Text size="xs" c="crimson.8" fw={700}>
              Projected Late Fees: {totalProjectedOverdueEgp.toFixed(2)} EGP
            </Text>
          </Paper>
        </Group>

        <Table.ScrollContainer minWidth={700}>
          <Table striped highlightOnHover verticalSpacing="sm">
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Book</Table.Th>
                <Table.Th>Member</Table.Th>
                <Table.Th>Due Date</Table.Th>
                <Table.Th>Days Late</Table.Th>
                <Table.Th>Projected Fine</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {overdueItems.map((item) => (
                <Table.Tr key={item.loanId}>
                  <Table.Td>
                    <Group gap="sm" wrap="nowrap">
                      <BookCover
                        isbn={item.isbn}
                        title={item.bookTitle}
                        size="xs"
                      />
                      <div>
                        <Text fw={600} size="sm">
                          {item.bookTitle}
                        </Text>
                        <Text size="xs" c="dimmed" ff="monospace">
                          {item.isbn}
                        </Text>
                      </div>
                    </Group>
                  </Table.Td>
                  <Table.Td>
                    <Group gap="xs" wrap="nowrap">
                      <Avatar size={28} radius="xl" color="crimson">
                        {item.memberName
                          .split(' ')
                          .map((n) => n[0])
                          .join('')
                          .slice(0, 2)}
                      </Avatar>
                      <div>
                        <Text size="sm" fw={600}>
                          {item.memberName}
                        </Text>
                        {item.memberEmail && (
                          <Text size="xs" c="dimmed">
                            {item.memberEmail}
                          </Text>
                        )}
                      </div>
                    </Group>
                  </Table.Td>
                  <Table.Td ff="monospace" fw={500}>
                    {item.dueDate}
                  </Table.Td>
                  <Table.Td>
                    <Badge color="crimson" variant="filled" size="sm">
                      {item.daysLate} days
                    </Badge>
                  </Table.Td>
                  <Table.Td fw={700} c="crimson.7">
                    {item.projectedFineEgp.toFixed(2)} EGP
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Table.ScrollContainer>
      </Paper>

      {/* Top 10 Most Borrowed Books & Member Fine Breakdown */}
      {isAdmin && dash && (
        <Grid gap="md">
          <Grid.Col span={{ base: 12, lg: 7 }}>
            <Paper className="lms-card" p="lg" h="100%">
              <Group justify="space-between" mb="md">
                <div>
                  <Group gap="xs">
                    <Award size={18} style={{ color: 'var(--lms-brass)' }} />
                    <Title order={4}>Top 10 Most Borrowed Books</Title>
                  </Group>
                  <Text size="xs" c="dimmed">
                    Ranked by cumulative checkout frequency across all copies
                  </Text>
                </div>
                <Badge variant="light" color="brass">
                  Collection Leaders
                </Badge>
              </Group>

              <Table.ScrollContainer minWidth={520}>
                <Table highlightOnHover verticalSpacing="sm">
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th w={48}>Rank</Table.Th>
                      <Table.Th>Title</Table.Th>
                      <Table.Th w="28%">Demand Index</Table.Th>
                      <Table.Th ta="right">Borrows</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {dash.topBooks.map((b, index) => {
                      const pct = Math.round((b.borrowCount / maxBorrows) * 100);
                      return (
                        <Table.Tr key={b.bookId}>
                          <Table.Td>
                            <Badge
                              circle
                              size="md"
                              variant={index < 3 ? 'filled' : 'light'}
                              color={
                                index === 0
                                  ? 'brass'
                                  : index === 1
                                    ? 'gray'
                                    : index === 2
                                      ? 'orange'
                                      : 'buckram'
                              }
                            >
                              {index + 1}
                            </Badge>
                          </Table.Td>
                          <Table.Td>
                            <Group gap="sm" wrap="nowrap">
                              <BookCover
                                isbn={b.isbn}
                                title={b.title}
                                size="xs"
                              />
                              <div>
                                <Text
                                  component={Link}
                                  to={`/books/${b.bookId}`}
                                  fw={600}
                                  size="sm"
                                  style={{
                                    color: 'var(--lms-ink)',
                                    textDecoration: 'none',
                                  }}
                                >
                                  {b.title}
                                </Text>
                                <Text size="xs" c="dimmed" ff="monospace">
                                  {b.isbn}
                                </Text>
                              </div>
                            </Group>
                          </Table.Td>
                          <Table.Td>
                            <Progress
                              value={pct}
                              color={index < 3 ? 'brass' : 'buckram'}
                              size="sm"
                              radius="xl"
                            />
                          </Table.Td>
                          <Table.Td ta="right" fw={700}>
                            {b.borrowCount}
                          </Table.Td>
                        </Table.Tr>
                      );
                    })}
                  </Table.Tbody>
                </Table>
              </Table.ScrollContainer>
            </Paper>
          </Grid.Col>

          <Grid.Col span={{ base: 12, lg: 5 }}>
            <Paper className="lms-card" p="lg" h="100%">
              <Group justify="space-between" mb="md">
                <div>
                  <Group gap="xs">
                    <TrendingUp size={18} style={{ color: 'var(--lms-green)' }} />
                    <Title order={4}>Unpaid Fines by Member</Title>
                  </Group>
                  <Text size="xs" c="dimmed">
                    Outstanding patron balances requiring settlement
                  </Text>
                </div>
                <Button
                  component={Link}
                  to="/staff/fines"
                  size="compact-xs"
                  variant="light"
                  color="buckram"
                >
                  Manage Fines
                </Button>
              </Group>

              <Table.ScrollContainer minWidth={380}>
                <Table verticalSpacing="sm">
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>Member</Table.Th>
                      <Table.Th>Fines</Table.Th>
                      <Table.Th ta="right">Balance (EGP)</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {(dash.unpaidFinesByMember ?? []).map((m) => (
                      <Table.Tr key={m.memberId}>
                        <Table.Td>
                          <Text fw={600} size="sm">
                            {m.memberName}
                          </Text>
                          <Text size="xs" c="dimmed">
                            {m.email}
                          </Text>
                        </Table.Td>
                        <Table.Td>
                          <Badge variant="light" color="crimson" size="sm">
                            {m.unpaidFineCount} unpaid
                          </Badge>
                        </Table.Td>
                        <Table.Td ta="right" fw={700} c="crimson.7">
                          {m.totalUnpaidEgp.toFixed(2)} EGP
                        </Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </Table.ScrollContainer>

              <Divider my="md" />

              <Box
                p="md"
                style={{
                  backgroundColor: 'var(--lms-surface-subtle)',
                  borderRadius: 12,
                  border: '1px solid var(--lms-border)',
                }}
              >
                <Group justify="space-between" mb={4}>
                  <Group gap={6}>
                    <CheckCircle2 size={16} style={{ color: 'var(--lms-green)' }} />
                    <Text size="xs" fw={700}>
                      Revenue & Settlement Summary
                    </Text>
                  </Group>
                  <Text size="xs" fw={700} c="buckram.7">
                    {collectionRatePct}% Settled
                  </Text>
                </Group>
                <Text size="xs" c="dimmed">
                  Reserved copies: <strong>{dash.summary.reservedCopies}</strong> · Lost:{' '}
                  <strong>{dash.summary.lostCopies}</strong> · Collected: <strong>{dash.summary.paidFinesEgp.toFixed(2)} EGP</strong> ·
                  Pending: <strong>{dash.summary.unpaidFinesEgp.toFixed(2)} EGP</strong>
                </Text>
              </Box>
            </Paper>
          </Grid.Col>
        </Grid>
      )}
    </Stack>
  );
}
