import { useState } from 'react';
import { Alert, Button, Paper, Select, SimpleGrid, Stack, Text, Title } from '@mantine/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CopyStatus,
  LoanRecord,
  MemberRecord,
  ReservationRecord,
} from '@library-lms/shared';
import dayjs from 'dayjs';
import { CopyStatusBadge } from '../components/StatusBadges';
import { PageHeader } from '../components/ui';
import { apiFetch } from '../lib/api';
import { usePolicy } from '../lib/policy';

interface CopyLookupItem {
  copyId: number;
  bookId: number;
  title: string;
  status: CopyStatus;
  activeLoanId: number | null;
  borrowerName: string | null;
  dueDate: string | null;
  daysLate: number | null;
  projectedFineEgp: number;
}

export function CirculationDeskPage() {
  const queryClient = useQueryClient();
  const policy = usePolicy();
  const [memberId, setMemberId] = useState<string | null>(null);
  const [issueCopyId, setIssueCopyId] = useState<string | null>(null);
  const [returnCopyId, setReturnCopyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [activityLog, setActivityLog] = useState<string[]>([]);

  const membersQuery = useQuery({
    queryKey: ['members', 'desk'],
    queryFn: () => apiFetch<MemberRecord[]>('/api/members'),
  });
  const copiesQuery = useQuery({
    queryKey: ['copies', 'desk'],
    queryFn: () => apiFetch<CopyLookupItem[]>('/api/copies'),
  });

  const reservationsQuery = useQuery({
    queryKey: ['reservations', 'desk'],
    queryFn: () => apiFetch<ReservationRecord[]>('/api/reservations'),
  });

  const onDone = (summary: string, detail = '') => {
    setFeedback({ ok: true, text: summary + detail });
    setActivityLog((prev) => [`${dayjs().format('HH:mm')}  ${summary}`, ...prev.slice(0, 7)]);
    for (const key of ['copies', 'members', 'loans', 'reservations']) {
      queryClient.invalidateQueries({ queryKey: [key] });
    }
  };
  const onError = (err: Error) => setFeedback({ ok: false, text: err.message });

  const issue = useMutation({
    mutationFn: (payload: { memberId: number; copyId: number }) =>
      apiFetch<LoanRecord>('/api/loans/issue', { method: 'POST', body: JSON.stringify(payload) }),
    onSuccess: (loan) => {
      setIssueCopyId(null);
      onDone(`Copy #${loan.copyId} issued to ${loan.memberName}.`, ` Due ${loan.dueDate}.`);
    },
    onError,
  });

  const returnLoan = useMutation({
    mutationFn: (loanId: number) =>
      apiFetch<{ loan: LoanRecord; fineCreated: { amount: number } | null }>(
        `/api/loans/${loanId}/return`,
        { method: 'POST' },
      ),
    onSuccess: ({ loan, fineCreated }) => {
      setReturnCopyId(null);
      const fine = fineCreated ? ` Fine: ${fineCreated.amount.toFixed(2)} EGP.` : '';
      onDone(`Copy #${loan.copyId} returned.${fine}`);
    },
    onError,
  });

  const members = membersQuery.data ?? [];
  const copies = copiesQuery.data ?? [];
  const member = members.find((m) => String(m.memberId) === memberId);
  // Only what can be lent now: free copies, plus those held for the chosen member
  const heldBookIds = new Set(
    (reservationsQuery.data ?? [])
      .filter((r) => r.status === 'ready' && String(r.memberId) === memberId)
      .map((r) => r.bookId),
  );
  const issuableCopies = copies.filter(
    (c) => c.status === 'available' || (c.status === 'reserved' && heldBookIds.has(c.bookId)),
  );
  // A held copy drops out of the list when another member is chosen
  const issueCopy = issuableCopies.find((c) => String(c.copyId) === issueCopyId);
  const returnCopy = copies.find((c) => String(c.copyId) === returnCopyId);
  const daysLate = returnCopy?.daysLate ?? 0;

  return (
    <Stack>
      <PageHeader title="Circulation" />

      {feedback && (
        <Alert
          color={feedback.ok ? 'buckram' : 'crimson'}
          withCloseButton
          onClose={() => setFeedback(null)}
        >
          {feedback.text}
        </Alert>
      )}

      <SimpleGrid cols={{ base: 1, md: 2 }}>
        <Paper withBorder p="lg">
          <Stack>
            <Title order={4}>Issue</Title>
            <Select
              label="Member"
              placeholder="Select member by name or email"
              searchable
              data={members.map((m) => ({
                value: String(m.memberId),
                label: m.email ? `${m.name} (${m.email})` : m.name,
              }))}
              value={memberId}
              onChange={setMemberId}
            />
            {member && (
              <Text size="sm" c="dimmed">
                Loans {member.activeLoanCount}/{policy?.maxActiveLoans ?? '…'} · Unpaid{' '}
                {member.unpaidFineTotal.toFixed(2)} EGP · Expires {member.membershipExpiry}
              </Text>
            )}
            <Select
              label="Copy"
              placeholder="Select a physical copy"
              searchable
              limit={50}
              data={issuableCopies.map((c) => ({
                value: String(c.copyId),
                label: `#${c.copyId} — ${c.title}${c.status === 'reserved' ? ' (held for this member)' : ''}`,
              }))}
              value={issueCopy ? issueCopyId : null}
              onChange={setIssueCopyId}
            />
            {issueCopy && <CopyStatusBadge status={issueCopy.status} />}
            <Button
              disabled={!memberId || !issueCopy}
              loading={issue.isPending}
              onClick={() =>
                issue.mutate({ memberId: Number(memberId), copyId: Number(issueCopyId) })
              }
            >
              Issue copy
            </Button>
          </Stack>
        </Paper>

        <Paper withBorder p="lg">
          <Stack>
            <Title order={4}>Return</Title>
            <Select
              label="Loaned copy"
              placeholder="Select an on-loan copy"
              searchable
              limit={50}
              data={copies
                .filter((c) => c.activeLoanId !== null)
                .map((c) => ({
                  value: String(c.copyId),
                  label: `#${c.copyId} — ${c.title} (${c.borrowerName})`,
                }))}
              value={returnCopyId}
              onChange={setReturnCopyId}
            />
            {returnCopy && (
              <Text size="sm" c={daysLate > 0 ? 'crimson' : 'dimmed'}>
                {returnCopy.borrowerName} · Due {returnCopy.dueDate}
                {daysLate > 0 &&
                  ` · ${daysLate} days late · Fine ${returnCopy.projectedFineEgp.toFixed(2)} EGP`}
              </Text>
            )}
            <Button
              disabled={!returnCopy?.activeLoanId}
              loading={returnLoan.isPending}
              onClick={() =>
                returnCopy?.activeLoanId && returnLoan.mutate(returnCopy.activeLoanId)
              }
            >
              Mark as returned
            </Button>
          </Stack>
        </Paper>
      </SimpleGrid>

      {activityLog.length > 0 && (
        <Paper withBorder p="md">
          <Title order={5} mb="xs">
            Recent activity
          </Title>
          {activityLog.map((entry, i) => (
            <Text key={i} size="sm" ff="monospace">
              {entry}
            </Text>
          ))}
        </Paper>
      )}
    </Stack>
  );
}
