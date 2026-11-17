import { useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Group,
  Modal,
  Paper,
  Select,
  Stack,
  Table,
  TextInput,
  Title,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CreateStaffDto } from '@library-lms/shared';
import { apiFetch } from '../lib/api';

interface StaffAccountRow {
  userId: number;
  email: string;
  role: 'staff' | 'admin';
  isActive: boolean;
  staffName: string;
  jobRole: string;
}

export function AdminStaffAccountsPage() {
  const queryClient = useQueryClient();
  const [opened, { open, close }] = useDisclosure(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [jobRole, setJobRole] = useState('Circulation Librarian');
  const [accountRole, setAccountRole] = useState<'staff' | 'admin'>('staff');
  const [tempPw, setTempPw] = useState<string | null>(null);

  const accountsQuery = useQuery({
    queryKey: ['admin', 'accounts'],
    queryFn: () => apiFetch<StaffAccountRow[]>('/api/admin/accounts'),
  });

  const createMutation = useMutation({
    mutationFn: (dto: CreateStaffDto) =>
      apiFetch<{ temporaryPassword: string }>('/api/admin/staff', {
        method: 'POST',
        body: JSON.stringify(dto),
      }),
    onSuccess: (res) => {
      setTempPw(res.temporaryPassword);
      setName('');
      setEmail('');
      close();
      queryClient.invalidateQueries({ queryKey: ['admin', 'accounts'] });
    },
  });

  const toggleActiveMutation = useMutation({
    mutationFn: (acc: StaffAccountRow) =>
      apiFetch(`/api/admin/accounts/${acc.userId}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !acc.isActive }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'accounts'] });
    },
  });

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Title order={2}>Staff Accounts & Roles</Title>
        <Button color="buckram" onClick={open}>
          Add Staff Account
        </Button>
      </Group>

      {tempPw && (
        <Alert
          color="brass"
          title="Temporary Password Generated"
          withCloseButton
          onClose={() => setTempPw(null)}
        >
          Temporary password:{' '}
          <strong style={{ fontFamily: 'JetBrains Mono' }}>{tempPw}</strong>
        </Alert>
      )}

      <Paper className="lms-card" p="md" radius="xs">
        <Table striped>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Name</Table.Th>
              <Table.Th>Job Title</Table.Th>
              <Table.Th>Email</Table.Th>
              <Table.Th>Role</Table.Th>
              <Table.Th>Status</Table.Th>
              <Table.Th>Action</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {(accountsQuery.data ?? []).map((acc) => (
              <Table.Tr key={acc.userId}>
                <Table.Td fw={600}>{acc.staffName}</Table.Td>
                <Table.Td>{acc.jobRole}</Table.Td>
                <Table.Td>{acc.email}</Table.Td>
                <Table.Td>
                  <Badge variant="outline" color="buckram" radius="xs">
                    {acc.role.toUpperCase()}
                  </Badge>
                </Table.Td>
                <Table.Td>
                  <Badge
                    variant="outline"
                    color={acc.isActive ? 'buckram' : 'crimson'}
                    radius="xs"
                  >
                    {acc.isActive ? 'Active' : 'Deactivated'}
                  </Badge>
                </Table.Td>
                <Table.Td>
                  <Button
                    size="xs"
                    variant="outline"
                    color={acc.isActive ? 'crimson' : 'buckram'}
                    onClick={() => toggleActiveMutation.mutate(acc)}
                  >
                    {acc.isActive ? 'Deactivate' : 'Reactivate'}
                  </Button>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Paper>

      <Modal opened={opened} onClose={close} title="Create Staff Account">
        <Stack gap="sm">
          <TextInput
            label="Full Name"
            required
            value={name}
            onChange={(e) => setName(e.currentTarget.value)}
          />
          <TextInput
            label="Email"
            required
            value={email}
            onChange={(e) => setEmail(e.currentTarget.value)}
          />
          <TextInput
            label="Job Title"
            required
            value={jobRole}
            onChange={(e) => setJobRole(e.currentTarget.value)}
          />
          <Select
            label="Account Role"
            data={[
              { value: 'staff', label: 'Staff' },
              { value: 'admin', label: 'Admin' },
            ]}
            value={accountRole}
            onChange={(val) => setAccountRole((val as 'staff' | 'admin') ?? 'staff')}
          />
          <Button
            color="buckram"
            loading={createMutation.isPending}
            onClick={() =>
              createMutation.mutate({
                name,
                email,
                jobRole,
                accountRole,
              })
            }
          >
            Create Staff Account
          </Button>
        </Stack>
      </Modal>
    </Stack>
  );
}
