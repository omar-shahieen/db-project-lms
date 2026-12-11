import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Alert, Badge, Button, Group, Modal, Select, Stack, Table, TextInput } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CreateStaffDto } from '@library-lms/shared';
import { UserPlus } from 'lucide-react';
import { ChangeRoleModal } from '../components/ChangeRoleModal';
import { DataTable, PageHeader } from '../components/ui';
import { apiFetch } from '../lib/api';
import { useAuth } from '../lib/auth-context';
import { notifyError } from '../lib/notify';

interface StaffAccountRow {
  userId: number;
  email: string;
  role: 'staff' | 'admin';
  isActive: boolean;
  staffName: string;
  jobRole: string;
}

const EMPTY_FORM: CreateStaffDto = { name: '', email: '', jobRole: '', accountRole: 'staff' };

export function AdminStaffAccountsPage() {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [opened, { open, close }] = useDisclosure(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [changingRole, setChangingRole] = useState<StaffAccountRow | null>(null);
  const [tempPassword, setTempPassword] = useState<string | null>(null);

  const accountsQuery = useQuery({
    queryKey: ['admin', 'accounts'],
    queryFn: () => apiFetch<StaffAccountRow[]>('/api/admin/accounts'),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin', 'accounts'] });

  const create = useMutation({
    mutationFn: (dto: CreateStaffDto) =>
      apiFetch<{ temporaryPassword: string }>('/api/admin/staff', {
        method: 'POST',
        body: JSON.stringify(dto),
      }),
    onSuccess: (res) => {
      setTempPassword(res.temporaryPassword);
      setForm(EMPTY_FORM);
      close();
      refresh();
    },
    onError: notifyError,
  });

  const toggleActive = useMutation({
    mutationFn: (account: StaffAccountRow) =>
      apiFetch(`/api/admin/accounts/${account.userId}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !account.isActive }),
      }),
    onSuccess: refresh,
    onError: notifyError,
  });

  const field = (key: 'name' | 'email' | 'jobRole') => ({
    value: form[key],
    onChange: (e: ChangeEvent<HTMLInputElement>) => {
      const { value } = e.currentTarget;
      setForm((prev) => ({ ...prev, [key]: value }));
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate(form);
  };

  return (
    <Stack>
      <PageHeader title="Staff Accounts">
        <Button leftSection={<UserPlus size={16} />} onClick={open}>
          Add account
        </Button>
      </PageHeader>

      {tempPassword && (
        <Alert
          color="brass"
          title="Temporary password (shown once)"
          withCloseButton
          onClose={() => setTempPassword(null)}
        >
          <strong>{tempPassword}</strong>
        </Alert>
      )}

      <DataTable columns={['Name', 'Job title', 'Email', 'Role', 'Status', 'Action']}>
        {(accountsQuery.data ?? []).map((account) => (
          <Table.Tr key={account.userId}>
            <Table.Td fw={600}>{account.staffName}</Table.Td>
            <Table.Td>{account.jobRole}</Table.Td>
            <Table.Td>{account.email}</Table.Td>
            <Table.Td>{account.role}</Table.Td>
            <Table.Td>
              <Badge variant="light" color={account.isActive ? 'buckram' : 'crimson'}>
                {account.isActive ? 'Active' : 'Deactivated'}
              </Badge>
            </Table.Td>
            <Table.Td>
              <Group gap="xs" wrap="nowrap">
                <Button
                  size="xs"
                  variant="light"
                  disabled={account.userId === user?.userId}
                  onClick={() => setChangingRole(account)}
                >
                  Change role
                </Button>
                <Button
                  size="xs"
                  variant="light"
                  color={account.isActive ? 'crimson' : 'buckram'}
                  disabled={account.userId === user?.userId}
                  onClick={() => toggleActive.mutate(account)}
                >
                  {account.isActive ? 'Deactivate' : 'Reactivate'}
                </Button>
              </Group>
            </Table.Td>
          </Table.Tr>
        ))}
      </DataTable>

      {changingRole && (
        <ChangeRoleModal account={changingRole} onClose={() => setChangingRole(null)} />
      )}

      <Modal opened={opened} onClose={close} title="Add staff account">
        <form onSubmit={submit}>
          <Stack gap="sm">
            <TextInput label="Full name" required {...field('name')} />
            <TextInput label="Email" type="email" required {...field('email')} />
            <TextInput label="Job title" required {...field('jobRole')} />
            <Select
              label="Role"
              allowDeselect={false}
              data={[
                { value: 'staff', label: 'Staff' },
                { value: 'admin', label: 'Admin' },
              ]}
              value={form.accountRole}
              onChange={(value) =>
                setForm((prev) => ({ ...prev, accountRole: value as 'staff' | 'admin' }))
              }
            />
            <Button type="submit" loading={create.isPending}>
              Create
            </Button>
          </Stack>
        </form>
      </Modal>
    </Stack>
  );
}
