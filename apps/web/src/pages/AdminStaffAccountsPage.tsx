import { useState } from 'react';
import { ChangeRoleModal } from '../components/ChangeRoleModal';
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Group,
  Modal,
  Paper,
  Select,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CreateStaffDto } from '@library-lms/shared';
import { ShieldCheck, UserPlus } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { notifyError } from '../lib/notify';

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
  const [changingRole, setChangingRole] = useState<StaffAccountRow | null>(null);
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
    onError: notifyError,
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
    onError: notifyError,
  });

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end" wrap="wrap">
        <div>
          <Badge color="crimson" variant="light" mb={4}>
            ROLE-BASED ACCESS CONTROL
          </Badge>
          <Title order={2}>Staff Accounts & Roles</Title>
          <Text size="sm" c="dimmed">
            Provision librarian and administrator accounts and enforce active
            session controls.
          </Text>
        </div>
        <Button
          color="buckram"
          leftSection={<UserPlus size={16} />}
          onClick={open}
        >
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

      <Paper className="lms-card" p={{ base: 'sm', sm: 'lg' }}>
        <Table.ScrollContainer minWidth={660}>
          <Table striped highlightOnHover verticalSpacing="sm">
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
                <Table.Td>
                  <Group gap="sm">
                    <Avatar
                      size={32}
                      radius="xl"
                      color={acc.role === 'admin' ? 'crimson' : 'buckram'}
                    >
                      {acc.staffName
                        .split(' ')
                        .map((n) => n[0])
                        .join('')
                        .slice(0, 2)}
                    </Avatar>
                    <Text fw={600} size="sm">
                      {acc.staffName}
                    </Text>
                  </Group>
                </Table.Td>
                <Table.Td>{acc.jobRole}</Table.Td>
                <Table.Td>{acc.email}</Table.Td>
                <Table.Td>
                  <Badge
                    variant="light"
                    color={acc.role === 'admin' ? 'crimson' : 'buckram'}
                    leftSection={<ShieldCheck size={11} />}
                  >
                    {acc.role.toUpperCase()}
                  </Badge>
                </Table.Td>
                <Table.Td>
                  <Badge
                    variant="light"
                    color={acc.isActive ? 'buckram' : 'crimson'}
                  >
                    {acc.isActive ? 'Active' : 'Deactivated'}
                  </Badge>
                </Table.Td>
                <Table.Td>
                  <Group gap="xs" wrap="nowrap">
                    <Button size="xs" variant="light" color="gray" onClick={() => setChangingRole(acc)}>
                      Change role
                    </Button>
                    <Button
                    size="xs"
                    variant="light"
                    color={acc.isActive ? 'crimson' : 'buckram'}
                    onClick={() => toggleActiveMutation.mutate(acc)}
                  >
                    {acc.isActive ? 'Deactivate' : 'Reactivate'}
                  </Button>
                    </Group>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
        </Table.ScrollContainer>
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
            onChange={(val) =>
              setAccountRole((val as 'staff' | 'admin') ?? 'staff')
            }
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
      {changingRole && <ChangeRoleModal account={changingRole} onClose={() => setChangingRole(null)} />}
    </Stack>
  );
}
