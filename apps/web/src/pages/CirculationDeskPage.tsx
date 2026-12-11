import { useState } from 'react';
import {
  Alert,
  Badge,
  Box,
  Button,
  Divider,
  Grid,
  Group,
  Paper,
  Progress,
  Select,
  Stack,
  Text,
  ThemeIcon,
  Title,
} from '@mantine/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { LoanRecord, ReservationRecord, MemberRecord } from '@library-lms/shared';
import dayjs from 'dayjs';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  History,
  UserCheck,
} from 'lucide-react';
import { BookCover } from '../components/BookCover';
import { CopyStatusBadge } from '../components/StatusBadges';
import { ApiError, apiFetch } from '../lib/api';
import { usePolicy } from '../lib/policy';

interface CopyLookupItem {
  copyId: number;
  bookId: number;
  title: string;
  isbn: string;
  status: 'available' | 'loaned' | 'reserved' | 'lost';
  activeLoanId: number | null;
  borrowerName: string | null;
  dueDate: string | null;
  daysLate: number | null;
  projectedFineEgp: number;
}

export function CirculationDeskPage() {
  const queryClient = useQueryClient();
  const policy = usePolicy();
  const maxLoans = policy?.maxActiveLoans ?? Infinity;
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);
  const [selectedIssueCopyId, setSelectedIssueCopyId] = useState<string | null>(
    null,
  );
  const [selectedReturnCopyId, setSelectedReturnCopyId] = useState<
    string | null
  >(null);
  const [issueFeedback, setIssueFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [returnFeedback, setReturnFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [activityLog, setActivityLog] = useState<string[]>([]);

  const membersQuery = useQuery({
    queryKey: ['members', 'desk'],
    queryFn: () => apiFetch<MemberRecord[]>('/api/members'),
  });

  const copiesQuery = useQuery({
    queryKey: ['copies', 'desk'],
    queryFn: () => apiFetch<CopyLookupItem[]>('/api/copies'),
  });

  const issueMutation = useMutation({
    mutationFn: (payload: { memberId: number; copyId: number }) =>
      apiFetch<LoanRecord>('/api/loans/issue', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: (loan) => {
      setIssueFeedback({
        type: 'success',
        text: `Copy #${loan.copyId} issued to ${loan.memberName} (Due ${loan.dueDate}).`,
      });
      setActivityLog((prev) => [
        `${dayjs().format('HH:mm')}  Copy #${loan.copyId} issued to ${loan.memberName}`,
        ...prev.slice(0, 7),
      ]);
      setSelectedIssueCopyId(null);
      queryClient.invalidateQueries({ queryKey: ['reservations'] });
      queryClient.invalidateQueries({ queryKey: ['copies'] });
      queryClient.invalidateQueries({ queryKey: ['members'] });
      queryClient.invalidateQueries({ queryKey: ['loans'] });
    },
    onError: (err) => {
      setIssueFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Unable to issue copy.',
      });
    },
  });

  const returnMutation = useMutation({
    mutationFn: (loanId: number) =>
      apiFetch<{ loan: LoanRecord; fineCreated: { amount: number } | null }>(
        `/api/loans/${loanId}/return`,
        { method: 'POST' },
      ),
    onSuccess: ({ loan, fineCreated }) => {
      const fineNote = fineCreated
        ? ` Fine applied: ${fineCreated.amount.toFixed(2)} EGP.`
        : ' (On time)';
      setReturnFeedback({
        type: 'success',
        text: `Copy #${loan.copyId} returned.${fineNote}`,
      });
      setActivityLog((prev) => [
        `${dayjs().format('HH:mm')}  Copy #${loan.copyId} returned${fineNote}`,
        ...prev.slice(0, 7),
      ]);
      setSelectedReturnCopyId(null);
      queryClient.invalidateQueries({ queryKey: ['reservations'] });
      queryClient.invalidateQueries({ queryKey: ['copies'] });
      queryClient.invalidateQueries({ queryKey: ['members'] });
      queryClient.invalidateQueries({ queryKey: ['loans'] });
    },
    onError: (err) => {
      setReturnFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Unable to return copy.',
      });
    },
  });

  const members = membersQuery.data ?? [];
  const copies = copiesQuery.data ?? [];

  const selectedMember = members.find(
    (m) => String(m.memberId) === selectedMemberId,
  );
  const selectedIssueCopy = copies.find(
    (c) => String(c.copyId) === selectedIssueCopyId,
  );
  const selectedReturnCopy = copies.find(
    (c) => String(c.copyId) === selectedReturnCopyId,
  );

  const loanedCopies = copies.filter((c) => c.activeLoanId !== null);
  const availableCopiesCount = copies.filter(
    (c) => c.status === 'available',
  ).length;
  const reservationsQuery = useQuery({
    queryKey: ['reservations', 'desk'],
    queryFn: () => apiFetch<ReservationRecord[]>('/api/reservations'),
  });
  const heldBookIds = new Set(
    (reservationsQuery.data ?? [])
      .filter((r) => r.status === 'ready' && String(r.memberId) === selectedMemberId)
      .map((r) => r.bookId),
  );
  const issuableCopies = copies.filter(
    (c) => c.status === 'available' || (c.status === 'reserved' && heldBookIds.has(c.bookId)),
  );
  const dueDatePreview = policy
    ? dayjs().add(policy.loanPeriodDays, 'day').format('YYYY-MM-DD')
    : '…';

  return (
    <Stack gap="lg">
      {/* Clean Header */}
      <Group justify="space-between" align="flex-end" wrap="wrap" gap="md">
        <div>
          <Title order={2}>Circulation Desk</Title>
          <Text size="sm" c="dimmed">
            Issue and return physical copies in seconds.
          </Text>
        </div>
        <Group gap="xs">
          <Badge variant="light" color="buckram" size="md">
            {availableCopiesCount} Available
          </Badge>
          <Badge variant="light" color="royal" size="md">
            {loanedCopies.length} On Loan
          </Badge>
        </Group>
      </Group>

      <Grid gap="lg">
        {/* ISSUE PANEL */}
        <Grid.Col span={{ base: 12, md: 6 }}>
          <Paper className="lms-card" p="lg" h="100%">
            <Stack gap="md">
              <Group justify="space-between">
                <Group gap="xs">
                  <ThemeIcon
                    size={36}
                    radius="md"
                    color="buckram"
                    variant="light"
                  >
                    <ArrowUpRight size={18} />
                  </ThemeIcon>
                  <div>
                    <Title order={4}>ISSUE A COPY</Title>
                    <Text size="xs" c="dimmed">
                      Check out a barcoded copy to an active patron
                    </Text>
                  </div>
                </Group>
                <Badge variant="light" color="buckram">
                  14-Day Loan
                </Badge>
              </Group>

              <Divider />

              {issueFeedback && (
                <Alert
                  color={
                    issueFeedback.type === 'success' ? 'buckram' : 'crimson'
                  }
                  variant="light"
                  icon={<CheckCircle2 size={16} />}
                >
                  {issueFeedback.text}
                </Alert>
              )}

              <Select
                label="Member"
                placeholder="Select member by name or email..."
                searchable
                data={members.map((m) => ({
                  value: String(m.memberId),
                  label: `${m.name} (${m.email})`,
                }))}
                value={selectedMemberId}
                onChange={setSelectedMemberId}
              />

              {selectedMember && (
                <div className="lms-due-slip">
                  <Group justify="space-between" mb={4}>
                    <Group gap={6}>
                      <UserCheck size={14} />
                      <Text size="xs" fw={700}>
                        {selectedMember.name}
                      </Text>
                    </Group>
                    <Text size="xs">
                      Expires: {selectedMember.membershipExpiry}
                    </Text>
                  </Group>
                  <Group justify="space-between" mb={4}>
                    <Text size="xs" fw={600}>
                      Active Loans: {selectedMember.activeLoanCount} / {policy?.maxActiveLoans ?? '…'}
                      {selectedMember.activeLoanCount >= maxLoans
                        ? ' (Limit Reached)'
                        : ''}
                    </Text>
                    <Text size="xs" c="dimmed">
                      Unpaid Fines: {selectedMember.unpaidFineTotal.toFixed(2)}{' '}
                      EGP
                    </Text>
                  </Group>
                  <Progress
                    value={(selectedMember.activeLoanCount / maxLoans) * 100}
                    color={
                      selectedMember.activeLoanCount >= maxLoans
                        ? 'crimson'
                        : 'buckram'
                    }
                    size="xs"
                    radius="xl"
                  />
                </div>
              )}

              <Select
                label="Copy ID or Title"
                placeholder="Select a physical copy..."
                searchable
                data={issuableCopies.map((c) => ({
                  value: String(c.copyId),
                  label: `#${c.copyId} — ${c.title}${c.status === 'reserved' ? ' (held for this member)' : ''}`,
                }))}
                value={selectedIssueCopyId}
                onChange={setSelectedIssueCopyId}
              />

              {selectedIssueCopy && (
                <Paper
                  p="sm"
                  style={{
                    backgroundColor: 'var(--lms-surface-subtle)',
                    border: '1px solid var(--lms-border)',
                  }}
                >
                  <Group gap="md" wrap="nowrap">
                    <BookCover
                      isbn={selectedIssueCopy.isbn}
                      title={selectedIssueCopy.title}
                      size="sm"
                    />
                    <Stack gap={4}>
                      <Text fw={700} size="sm">
                        {selectedIssueCopy.title}
                      </Text>
                      <Group gap="xs">
                        <CopyStatusBadge status={selectedIssueCopy.status} />
                      </Group>
                    </Stack>
                  </Group>
                </Paper>
              )}

              <Group justify="space-between" align="center">
                <Group gap={6}>
                  <Clock size={14} style={{ color: 'var(--lms-muted)' }} />
                  <Text size="xs" ff="monospace" c="dimmed">
                    Due Date Stamp: {dueDatePreview} {policy && `(${policy.loanPeriodDays} days)`}
                  </Text>
                </Group>
              </Group>

              <Button
                color="buckram"
                size="md"
                disabled={!selectedMemberId || !selectedIssueCopyId}
                loading={issueMutation.isPending}
                onClick={() =>
                  issueMutation.mutate({
                    memberId: Number(selectedMemberId),
                    copyId: Number(selectedIssueCopyId),
                  })
                }
              >
                Issue copy
              </Button>
            </Stack>
          </Paper>
        </Grid.Col>

        {/* RETURN PANEL */}
        <Grid.Col span={{ base: 12, md: 6 }}>
          <Paper className="lms-card" p="lg" h="100%">
            <Stack gap="md">
              <Group justify="space-between">
                <Group gap="xs">
                  <ThemeIcon
                    size={36}
                    radius="md"
                    color="royal"
                    variant="light"
                  >
                    <ArrowDownLeft size={18} />
                  </ThemeIcon>
                  <div>
                    <Title order={4}>QUICK RETURN</Title>
                    <Text size="xs" c="dimmed">
                      Check in a returned copy & auto-calculate fines
                    </Text>
                  </div>
                </Group>
                <Badge variant="light" color="royal">
                  Auto-Trigger
                </Badge>
              </Group>

              <Divider />

              {returnFeedback && (
                <Alert
                  color={
                    returnFeedback.type === 'success' ? 'buckram' : 'crimson'
                  }
                  variant="light"
                >
                  {returnFeedback.text}
                </Alert>
              )}

              <Select
                label="Loaned Copy"
                placeholder="Select an on-loan copy..."
                searchable
                data={loanedCopies.map((c) => ({
                  value: String(c.copyId),
                  label: `#${c.copyId} — ${c.title} (${c.borrowerName})`,
                }))}
                value={selectedReturnCopyId}
                onChange={setSelectedReturnCopyId}
              />

              {selectedReturnCopy && (
                <div className="lms-due-slip">
                  <Group gap="md" wrap="nowrap">
                    <BookCover
                      isbn={selectedReturnCopy.isbn}
                      title={selectedReturnCopy.title}
                      size="sm"
                    />
                    <Stack gap={2}>
                      <Text fw={700} size="sm">
                        {selectedReturnCopy.title}
                      </Text>
                      <Text size="xs">
                        Loaned to: {selectedReturnCopy.borrowerName}
                      </Text>
                      <Text
                        size="xs"
                        fw={600}
                        c={
                          (selectedReturnCopy.daysLate ?? 0) > 0
                            ? 'crimson.6'
                            : undefined
                        }
                      >
                        Due Date: {selectedReturnCopy.dueDate}
                        {(selectedReturnCopy.daysLate ?? 0) > 0
                          ? ` (${selectedReturnCopy.daysLate} DAYS LATE)`
                          : ' (On time)'}
                      </Text>
                      {(selectedReturnCopy.daysLate ?? 0) > 0 && (
                        <Text size="xs" c="crimson.6" fw={700}>
                          Accrued Fine:{' '}
                          {selectedReturnCopy.projectedFineEgp.toFixed(2)}{' '}
                          EGP (Auto-applied)
                        </Text>
                      )}
                    </Stack>
                  </Group>
                </div>
              )}

              <Button
                color="royal"
                size="md"
                disabled={!selectedReturnCopy?.activeLoanId}
                loading={returnMutation.isPending}
                onClick={() =>
                  selectedReturnCopy?.activeLoanId &&
                  returnMutation.mutate(selectedReturnCopy.activeLoanId)
                }
              >
                Mark as returned
              </Button>

              <Divider my={4} />

              <Box
                p="sm"
                style={{
                  backgroundColor: 'var(--lms-surface-subtle)',
                  borderRadius: 10,
                  border: '1px solid var(--lms-border)',
                }}
              >
                <Group gap={6} mb={6}>
                  <History size={14} style={{ color: 'var(--lms-muted)' }} />
                  <Text size="xs" fw={700}>
                    RECENT DESK ACTIVITY
                  </Text>
                </Group>
                {activityLog.length === 0 ? (
                  <Text size="xs" c="dimmed">
                    No circulation events in this session yet.
                  </Text>
                ) : (
                  <Stack gap={4}>
                    {activityLog.map((entry, idx) => (
                      <Text key={idx} size="xs" ff="monospace">
                        {entry}
                      </Text>
                    ))}
                  </Stack>
                )}
              </Box>
            </Stack>
          </Paper>
        </Grid.Col>
      </Grid>
    </Stack>
  );
}
