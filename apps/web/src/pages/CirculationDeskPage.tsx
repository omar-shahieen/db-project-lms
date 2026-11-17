import { useState } from 'react';
import {
  Alert,
  Button,
  Grid,
  Paper,
  Select,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { LoanRecord, MemberRecord } from '@library-lms/shared';
import dayjs from 'dayjs';
import { apiFetch, ApiError } from '../lib/api';
import { CopyStatusBadge, SpineCallNumber } from '../components/StatusBadges';

interface CopyLookupItem {
  copyId: number;
  bookId: number;
  title: string;
  isbn: string;
  shelfLocation: string;
  status: 'available' | 'loaned' | 'reserved' | 'lost';
  activeLoanId: number | null;
  borrowerName: string | null;
  dueDate: string | null;
  daysLate: number | null;
}

export function CirculationDeskPage() {
  const queryClient = useQueryClient();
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
  const dueDatePreview = dayjs().add(14, 'day').format('YYYY-MM-DD');

  return (
    <Stack gap="md">
      <div>
        <Title order={2}>Circulation Desk</Title>
        <Text size="sm" c="dimmed">
          Issue and return physical copies in seconds. All 5-loan, expiry, and
          fine rules are enforced atomically in PostgreSQL.
        </Text>
      </div>

      <Grid>
        <Grid.Col span={{ base: 12, md: 6 }}>
          <Paper className="lms-card" p="lg" radius="xs" h="100%">
            <Stack gap="md">
              <Title order={3}>ISSUE A COPY</Title>

              {issueFeedback && (
                <Alert
                  color={issueFeedback.type === 'success' ? 'buckram' : 'crimson'}
                  variant="outline"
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
                  <Text size="xs">
                    Expires: {selectedMember.membershipExpiry}
                  </Text>
                  <Text size="xs" fw={600}>
                    Active Loans: {selectedMember.activeLoanCount} / 5
                    {selectedMember.activeLoanCount >= 5
                      ? ' (Limit Reached)'
                      : ''}
                  </Text>
                </div>
              )}

              <Select
                label="Copy ID or Title"
                placeholder="Select a physical copy..."
                searchable
                data={copies.map((c) => ({
                  value: String(c.copyId),
                  label: `#${c.copyId} — ${c.title} [${c.shelfLocation}] (${c.status})`,
                }))}
                value={selectedIssueCopyId}
                onChange={setSelectedIssueCopyId}
              />

              {selectedIssueCopy && (
                <Stack gap={4}>
                  <div>
                    <SpineCallNumber location={selectedIssueCopy.shelfLocation} />{' '}
                    <CopyStatusBadge status={selectedIssueCopy.status} />
                  </div>
                </Stack>
              )}

              <Text size="xs" ff="monospace" c="dimmed">
                Due Date Stamp: {dueDatePreview} (14 days)
              </Text>

              <Button
                color="buckram"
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

        <Grid.Col span={{ base: 12, md: 6 }}>
          <Paper className="lms-card" p="lg" radius="xs" h="100%">
            <Stack gap="md">
              <Title order={3}>QUICK RETURN</Title>

              {returnFeedback && (
                <Alert
                  color={returnFeedback.type === 'success' ? 'buckram' : 'crimson'}
                  variant="outline"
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
                    <Text size="xs" c="crimson.6" fw={600}>
                      Accrued Fine:{' '}
                      {Math.min(
                        (selectedReturnCopy.daysLate ?? 0) * 5,
                        100,
                      ).toFixed(2)}{' '}
                      EGP (Auto-applied)
                    </Text>
                  )}
                </div>
              )}

              <Button
                color="dark"
                disabled={!selectedReturnCopy?.activeLoanId}
                loading={returnMutation.isPending}
                onClick={() =>
                  selectedReturnCopy?.activeLoanId &&
                  returnMutation.mutate(selectedReturnCopy.activeLoanId)
                }
              >
                Mark as returned
              </Button>

              <div>
                <Text size="xs" fw={700} mb={4}>
                  RECENT DESK ACTIVITY
                </Text>
                {activityLog.length === 0 ? (
                  <Text size="xs" c="dimmed">
                    No circulation events in this session yet.
                  </Text>
                ) : (
                  activityLog.map((entry, idx) => (
                    <Text key={idx} size="xs" ff="monospace">
                      {entry}
                    </Text>
                  ))
                )}
              </div>
            </Stack>
          </Paper>
        </Grid.Col>
      </Grid>
    </Stack>
  );
}
