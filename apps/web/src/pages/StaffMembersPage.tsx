import { useState, type ChangeEvent, type FormEvent } from 'react';
import { Alert, Badge, Button, Group, Modal, Stack, Table, Text, TextInput } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CreateMemberDto, MemberRecord } from '@library-lms/shared';
import dayjs from 'dayjs';
import { Search, UserPlus } from 'lucide-react';
import { EditMemberModal } from '../components/EditMemberModal';
import { DataTable, PageHeader } from '../components/ui';
import { apiFetch } from '../lib/api';
import { useAuth } from '../lib/auth-context';
import { notifyError, notifySuccess } from '../lib/notify';
import { usePolicy } from '../lib/policy';

// An empty expiry means "use the default term from the library policy"
const EMPTY_FORM = { name: '', email: '', phone: '', membershipExpiry: '' };

export function StaffMembersPage() {
  const queryClient = useQueryClient();
  const policy = usePolicy();
  const { user } = useAuth();
  const [editing, setEditing] = useState<MemberRecord | null>(null);
  const [deleting, setDeleting] = useState<MemberRecord | null>(null);
  const [search, setSearch] = useState('');
  const [opened, { open, close }] = useDisclosure(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [account, setAccount] = useState<{ email: string; password: string } | null>(null);

  const membersQuery = useQuery({
    queryKey: ['members', search],
    queryFn: () => {
      const qs = search ? `?q=${encodeURIComponent(search)}` : '';
      return apiFetch<MemberRecord[]>(`/api/members${qs}`);
    },
  });

  const create = useMutation({
    mutationFn: (dto: CreateMemberDto) =>
      apiFetch<{ member: MemberRecord; temporaryPassword: string }>('/api/members', {
        method: 'POST',
        body: JSON.stringify(dto),
      }),
    onSuccess: (res) => {
      setAccount({ email: res.member.email ?? res.member.name, password: res.temporaryPassword });
      setForm(EMPTY_FORM);
      close();
      queryClient.invalidateQueries({ queryKey: ['members'] });
    },
    onError: notifyError,
  });

  const remove = useMutation({
    mutationFn: (memberId: number) => apiFetch(`/api/members/${memberId}`, { method: 'DELETE' }),
    onSuccess: () => {
      notifySuccess('Member deleted');
      setDeleting(null);
      queryClient.invalidateQueries({ queryKey: ['members'] });
    },
    onError: notifyError,
  });

  const defaultExpiry = policy
    ? dayjs().add(policy.membershipTermMonths, 'month').format('YYYY-MM-DD')
    : '';
  const membershipExpiry = form.membershipExpiry || defaultExpiry;

  const field = (key: keyof typeof EMPTY_FORM) => ({
    value: form[key],
    onChange: (e: ChangeEvent<HTMLInputElement>) => {
      const { value } = e.currentTarget;
      setForm((prev) => ({ ...prev, [key]: value }));
    },
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    create.mutate({ ...form, phone: form.phone || null, membershipExpiry });
  };

  const today = dayjs().format('YYYY-MM-DD');

  return (
    <Stack>
      <PageHeader title="Members">
        <Button leftSection={<UserPlus size={16} />} onClick={open}>
          Register member
        </Button>
      </PageHeader>

      {account && (
        <Alert
          color="brass"
          title="Temporary password (shown once)"
          withCloseButton
          onClose={() => setAccount(null)}
        >
          {account.email}: <strong>{account.password}</strong>
        </Alert>
      )}

      <TextInput
        aria-label="Search members"
        placeholder="Search name, email or phone"
        leftSection={<Search size={16} />}
        value={search}
        onChange={(e) => setSearch(e.currentTarget.value)}
      />

      <DataTable columns={['Member', 'Email', 'Expiry', 'Loans', 'Unpaid fines', 'Action']}>
        {(membersQuery.data ?? []).map((m) => (
          <Table.Tr key={m.memberId}>
            <Table.Td>
              <Text size="sm" fw={600}>
                {m.name}
              </Text>
              <Text size="xs" c="dimmed">
                {m.phone}
              </Text>
            </Table.Td>
            <Table.Td>{m.email}</Table.Td>
            <Table.Td>
              <Group gap="xs">
                {m.membershipExpiry}
                {m.membershipExpiry < today && (
                  <Badge color="crimson" variant="light">
                    Expired
                  </Badge>
                )}
              </Group>
            </Table.Td>
            <Table.Td>
              {m.activeLoanCount} / {policy?.maxActiveLoans ?? '…'}
            </Table.Td>
            <Table.Td c={m.unpaidFineTotal > 0 ? 'crimson' : undefined}>
              {m.unpaidFineTotal.toFixed(2)} EGP
            </Table.Td>
            <Table.Td>
              <Group gap="xs" wrap="nowrap">
                <Button size="xs" variant="light" onClick={() => setEditing(m)}>
                  Edit
                </Button>
                {user?.role === 'admin' && (
                  <Button size="xs" variant="light" color="crimson" onClick={() => setDeleting(m)}>
                    Delete
                  </Button>
                )}
              </Group>
            </Table.Td>
          </Table.Tr>
        ))}
      </DataTable>

      {editing && <EditMemberModal member={editing} onClose={() => setEditing(null)} />}

      <Modal opened={deleting !== null} onClose={() => setDeleting(null)} title="Delete member">
        <Stack gap="sm">
          <Text size="sm">
            Delete <strong>{deleting?.name}</strong>? Their account is deactivated and their holds are
            cancelled. Loan and fine history is kept.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setDeleting(null)}>
              Cancel
            </Button>
            <Button
              color="crimson"
              loading={remove.isPending}
              onClick={() => deleting && remove.mutate(deleting.memberId)}
            >
              Delete
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Modal opened={opened} onClose={close} title="Register member">
        <form onSubmit={submit}>
          <Stack gap="sm">
            <TextInput label="Full name" required {...field('name')} />
            <TextInput label="Email" type="email" required {...field('email')} />
            <TextInput label="Phone" {...field('phone')} />
            <TextInput label="Membership expiry" type="date" required {...field('membershipExpiry')} value={membershipExpiry} />
            <Button type="submit" loading={create.isPending}>
              Create
            </Button>
          </Stack>
        </form>
      </Modal>
    </Stack>
  );
}
