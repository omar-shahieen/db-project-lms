import { useState } from 'react';
import { AdjustFineModal } from '../components/AdjustFineModal';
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
import type { FineRecord } from '@library-lms/shared';
import { CheckCircle2, Coins, CreditCard, ShieldAlert } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { notifyError } from '../lib/notify';
import { usePolicy } from '../lib/policy';
import { useAuth } from '../lib/auth-context';

export function StaffFinesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const policy = usePolicy();
  const [adjusting, setAdjusting] = useState<FineRecord | null>(null);

  const finesQuery = useQuery({
    queryKey: ['fines', 'all'],
    queryFn: () => apiFetch<FineRecord[]>('/api/fines'),
  });

  const payMutation = useMutation({
    mutationFn: (fineId: number) =>
      apiFetch(`/api/fines/${fineId}/pay`, { method: 'POST' }),
    onSuccess: () => {
      notifications.show({
        title: 'Payment recorded',
        message: 'Fine marked as paid.',
        color: 'buckram',
      });
      queryClient.invalidateQueries({ queryKey: ['fines'] });
    },
    onError: notifyError,
  });

  const waiveMutation = useMutation({
    mutationFn: (fineId: number) =>
      apiFetch(`/api/fines/${fineId}/waive`, {
        method: 'PATCH',
        body: JSON.stringify({ amount: 0, paid: true }),
      }),
    onSuccess: () => {
      notifications.show({
        title: 'Fine waived',
        message: 'Fine waived by administrator.',
        color: 'buckram',
      });
      queryClient.invalidateQueries({ queryKey: ['fines'] });
    },
    onError: notifyError,
  });

  const fines = finesQuery.data ?? [];
  const unpaidTotal = fines
    .filter((f) => !f.paid)
    .reduce((s, f) => s + f.amount, 0);
  const paidTotal = fines
    .filter((f) => f.paid)
    .reduce((s, f) => s + f.amount, 0);

  return (
    <Stack gap="lg">
      <div>
        <Badge color="brass" variant="light" mb={4}>
          FINANCIAL LEDGER
        </Badge>
        <Title order={2}>Fines & Settlements</Title>
        <Text size="sm" c="dimmed">
          {policy && `Late returns accrue ${policy.finePerDayEgp.toFixed(2)} EGP/day, capped at ${policy.fineCapEgp.toFixed(2)} EGP.`}
        </Text>
      </div>

      <Grid gap="md">
        <Grid.Col span={{ base: 12, sm: 4 }}>
          <Paper className="lms-kpi-card" p="md">
            <Group justify="space-between">
              <div>
                <Text size="xs" c="dimmed" fw={700} tt="uppercase">
                  Outstanding Balance
                </Text>
                <Title order={3} mt={2} c="crimson.6">
                  {unpaidTotal.toFixed(2)} EGP
                </Title>
              </div>
              <ThemeIcon size={38} radius="md" variant="light" color="crimson">
                <ShieldAlert size={20} />
              </ThemeIcon>
            </Group>
          </Paper>
        </Grid.Col>
        <Grid.Col span={{ base: 12, sm: 4 }}>
          <Paper className="lms-kpi-card" p="md">
            <Group justify="space-between">
              <div>
                <Text size="xs" c="dimmed" fw={700} tt="uppercase">
                  Collected Revenue
                </Text>
                <Title order={3} mt={2} c="buckram.7">
                  {paidTotal.toFixed(2)} EGP
                </Title>
              </div>
              <ThemeIcon size={38} radius="md" variant="light" color="buckram">
                <CheckCircle2 size={20} />
              </ThemeIcon>
            </Group>
          </Paper>
        </Grid.Col>
        <Grid.Col span={{ base: 12, sm: 4 }}>
          <Paper className="lms-kpi-card" p="md">
            <Group justify="space-between">
              <div>
                <Text size="xs" c="dimmed" fw={700} tt="uppercase">
                  Total Fine Records
                </Text>
                <Title order={3} mt={2}>
                  {fines.length}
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
        <Table.ScrollContainer minWidth={660}>
          <Table striped highlightOnHover verticalSpacing="sm">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Member</Table.Th>
              <Table.Th>Book</Table.Th>
              <Table.Th>Due Date</Table.Th>
              <Table.Th>Amount</Table.Th>
              <Table.Th>Status</Table.Th>
              <Table.Th>Action</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {fines.map((f) => (
              <Table.Tr key={f.fineId}>
                <Table.Td>
                  <Text fw={600} size="sm">
                    {f.memberName}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {f.memberEmail}
                  </Text>
                </Table.Td>
                <Table.Td fw={500}>{f.bookTitle}</Table.Td>
                <Table.Td ff="monospace">{f.dueDate}</Table.Td>
                <Table.Td fw={700}>{f.amount.toFixed(2)} EGP</Table.Td>
                <Table.Td>
                  <Badge
                    color={f.paid ? 'buckram' : 'crimson'}
                    variant="light"
                  >
                    {f.paid ? 'Paid' : 'Unpaid'}
                  </Badge>
                </Table.Td>
                <Table.Td>
                  {!f.paid && (
                    <Group gap="xs">
                      <Button
                        size="xs"
                        color="buckram"
                        leftSection={<CreditCard size={13} />}
                        loading={payMutation.isPending}
                        onClick={() => payMutation.mutate(f.fineId)}
                      >
                        Record Payment
                      </Button>
                      {user?.role === 'admin' && (
                        <Button size="xs" variant="light" color="gray" onClick={() => setAdjusting(f)}>
                          Adjust
                        </Button>
                      )}
                      {user?.role === 'admin' && (
                        <Button
                          size="xs"
                          variant="light"
                          color="gray"
                          loading={waiveMutation.isPending}
                          onClick={() => waiveMutation.mutate(f.fineId)}
                        >
                          Waive
                        </Button>
                      )}
                    </Group>
                  )}
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
        </Table.ScrollContainer>
      </Paper>
      {adjusting && <AdjustFineModal fine={adjusting} onClose={() => setAdjusting(null)} />}
    </Stack>
  );
}
