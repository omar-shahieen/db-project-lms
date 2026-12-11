import { useState } from 'react';
import { Badge, Button, Group, SimpleGrid, Stack, Table, Text } from '@mantine/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { FineRecord } from '@library-lms/shared';
import { AdjustFineModal } from '../components/AdjustFineModal';
import { DataTable, PageHeader, Stat } from '../components/ui';
import { apiFetch } from '../lib/api';
import { useAuth } from '../lib/auth-context';
import { notifyError, notifySuccess } from '../lib/notify';

export function StaffFinesPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [adjusting, setAdjusting] = useState<FineRecord | null>(null);

  const finesQuery = useQuery({
    queryKey: ['fines', 'all'],
    queryFn: () => apiFetch<FineRecord[]>('/api/fines'),
  });

  const onSuccess = (message: string) => () => {
    notifySuccess(message);
    queryClient.invalidateQueries({ queryKey: ['fines'] });
  };

  const pay = useMutation({
    mutationFn: (fineId: number) => apiFetch(`/api/fines/${fineId}/pay`, { method: 'POST' }),
    onSuccess: onSuccess('Payment recorded'),
    onError: notifyError,
  });

  const waive = useMutation({
    mutationFn: (fineId: number) =>
      apiFetch(`/api/fines/${fineId}/waive`, {
        method: 'PATCH',
        body: JSON.stringify({ amount: 0, paid: true }),
      }),
    onSuccess: onSuccess('Fine waived'),
    onError: notifyError,
  });

  const fines = finesQuery.data ?? [];
  const total = (paid: boolean) =>
    fines.filter((f) => f.paid === paid).reduce((sum, f) => sum + f.amount, 0);

  return (
    <Stack>
      <PageHeader title="Fines" />

      <SimpleGrid cols={{ base: 1, xs: 2 }}>
        <Stat label="Outstanding" value={`${total(false).toFixed(2)} EGP`} color="crimson" />
        <Stat label="Collected" value={`${total(true).toFixed(2)} EGP`} />
      </SimpleGrid>

      <DataTable columns={['Member', 'Book', 'Due', 'Amount', 'Status', 'Action']}>
        {fines.map((fine) => (
          <Table.Tr key={fine.fineId}>
            <Table.Td>
              <Text size="sm" fw={600}>
                {fine.memberName}
              </Text>
              <Text size="xs" c="dimmed">
                {fine.memberEmail}
              </Text>
            </Table.Td>
            <Table.Td>{fine.bookTitle}</Table.Td>
            <Table.Td>{fine.dueDate}</Table.Td>
            <Table.Td>{fine.amount.toFixed(2)} EGP</Table.Td>
            <Table.Td>
              <Badge color={fine.paid ? 'buckram' : 'crimson'} variant="light">
                {fine.paid ? 'Paid' : 'Unpaid'}
              </Badge>
            </Table.Td>
            <Table.Td>
              {!fine.paid && (
                <Group gap="xs" wrap="nowrap">
                  <Button size="xs" loading={pay.isPending} onClick={() => pay.mutate(fine.fineId)}>
                    Record payment
                  </Button>
                  {user?.role === 'admin' && (
                    <>
                      <Button size="xs" variant="light" onClick={() => setAdjusting(fine)}>
                        Adjust
                      </Button>
                      <Button
                        size="xs"
                        variant="light"
                        color="gray"
                        loading={waive.isPending}
                        onClick={() => waive.mutate(fine.fineId)}
                      >
                        Waive
                      </Button>
                    </>
                  )}
                </Group>
              )}
            </Table.Td>
          </Table.Tr>
        ))}
      </DataTable>

      {adjusting && <AdjustFineModal fine={adjusting} onClose={() => setAdjusting(null)} />}
    </Stack>
  );
}
