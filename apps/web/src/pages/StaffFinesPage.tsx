import {
  Badge,
  Button,
  Group,
  Paper,
  Stack,
  Table,
  Text,
  Title,
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { FineRecord } from '@library-lms/shared';
import { apiFetch } from '../lib/api';
import { useAuth } from '../lib/auth-context';

export function StaffFinesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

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
  });

  return (
    <Stack gap="md">
      <div>
        <Title order={2}>Fines & Settlements</Title>
        <Text size="sm" c="dimmed">
          Late returns accrue 5.00 EGP/day, capped at 100.00 EGP.
        </Text>
      </div>

      <Paper className="lms-card" p="md" radius="xs">
        <Table striped>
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
            {(finesQuery.data ?? []).map((f) => (
              <Table.Tr key={f.fineId}>
                <Table.Td>
                  <Text fw={600} size="sm">
                    {f.memberName}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {f.memberEmail}
                  </Text>
                </Table.Td>
                <Table.Td>{f.bookTitle}</Table.Td>
                <Table.Td ff="monospace">{f.dueDate}</Table.Td>
                <Table.Td fw={600}>{f.amount.toFixed(2)} EGP</Table.Td>
                <Table.Td>
                  <Badge
                    color={f.paid ? 'buckram' : 'crimson'}
                    variant="outline"
                    radius="xs"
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
                        loading={payMutation.isPending}
                        onClick={() => payMutation.mutate(f.fineId)}
                      >
                        Record Payment
                      </Button>
                      {user?.role === 'admin' && (
                        <Button
                          size="xs"
                          variant="outline"
                          color="dark"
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
      </Paper>
    </Stack>
  );
}
