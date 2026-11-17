import { useState } from 'react';
import {
  Alert,
  Button,
  Group,
  Modal,
  Paper,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CreateMemberDto, MemberRecord } from '@library-lms/shared';
import dayjs from 'dayjs';
import { apiFetch, ApiError } from '../lib/api';

export function StaffMembersPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [opened, { open, close }] = useDisclosure(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [expiry, setExpiry] = useState(
    dayjs().add(1, 'year').format('YYYY-MM-DD'),
  );
  const [tempPasswordBanner, setTempPasswordBanner] = useState<{
    email: string;
    password: string;
  } | null>(null);

  const membersQuery = useQuery({
    queryKey: ['members', search],
    queryFn: () => {
      const qs = search ? `?q=${encodeURIComponent(search)}` : '';
      return apiFetch<MemberRecord[]>(`/api/members${qs}`);
    },
  });

  const createMutation = useMutation({
    mutationFn: (dto: CreateMemberDto) =>
      apiFetch<{ member: MemberRecord; temporaryPassword: string }>(
        '/api/members',
        {
          method: 'POST',
          body: JSON.stringify(dto),
        },
      ),
    onSuccess: (res) => {
      setTempPasswordBanner({
        email: res.member.email,
        password: res.temporaryPassword,
      });
      setName('');
      setEmail('');
      setPhone('');
      close();
      queryClient.invalidateQueries({ queryKey: ['members'] });
    },
    onError: (err) => {
      notifications.show({
        title: 'Registration failed',
        message: err instanceof ApiError ? err.message : 'Request failed',
        color: 'crimson',
      });
    },
  });

  const resetMutation = useMutation({
    mutationFn: (memberId: number) =>
      apiFetch<{ temporaryPassword: string }>(
        `/api/members/${memberId}/reset-password`,
        { method: 'POST' },
      ),
    onSuccess: (res) => {
      setTempPasswordBanner({
        email: 'Member account reset',
        password: res.temporaryPassword,
      });
    },
  });

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <div>
          <Title order={2}>Members</Title>
          <Text size="sm" c="dimmed">
            Register patrons, inspect active loan counts, and issue temporary
            password resets.
          </Text>
        </div>
        <Button color="buckram" onClick={open}>
          Register Member
        </Button>
      </Group>

      {tempPasswordBanner && (
        <Alert
          color="brass"
          title="Temporary Password Generated (Shown Once)"
          withCloseButton
          onClose={() => setTempPasswordBanner(null)}
        >
          <Text size="sm">
            Account: <strong>{tempPasswordBanner.email}</strong> — Temporary
            Password:{' '}
            <strong style={{ fontFamily: 'JetBrains Mono' }}>
              {tempPasswordBanner.password}
            </strong>
          </Text>
        </Alert>
      )}

      <Paper className="lms-card" p="md" radius="xs">
        <TextInput
          placeholder="Filter by name, email, or phone..."
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
          mb="md"
        />

        <Table striped>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Name</Table.Th>
              <Table.Th>Email</Table.Th>
              <Table.Th>Expiry</Table.Th>
              <Table.Th>Active Loans</Table.Th>
              <Table.Th>Unpaid Fines</Table.Th>
              <Table.Th>Action</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {(membersQuery.data ?? []).map((m) => (
              <Table.Tr key={m.memberId}>
                <Table.Td fw={600}>{m.name}</Table.Td>
                <Table.Td>{m.email}</Table.Td>
                <Table.Td ff="monospace">{m.membershipExpiry}</Table.Td>
                <Table.Td>{m.activeLoanCount} / 5</Table.Td>
                <Table.Td>{m.unpaidFineTotal.toFixed(2)} EGP</Table.Td>
                <Table.Td>
                  <Button
                    size="xs"
                    variant="outline"
                    color="dark"
                    loading={resetMutation.isPending}
                    onClick={() => resetMutation.mutate(m.memberId)}
                  >
                    Reset Password
                  </Button>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Paper>

      <Modal opened={opened} onClose={close} title="Register New Member">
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
            label="Phone"
            value={phone}
            onChange={(e) => setPhone(e.currentTarget.value)}
          />
          <TextInput
            label="Membership Expiry (YYYY-MM-DD)"
            required
            value={expiry}
            onChange={(e) => setExpiry(e.currentTarget.value)}
          />
          <Button
            color="buckram"
            loading={createMutation.isPending}
            onClick={() =>
              createMutation.mutate({
                name,
                email,
                phone: phone || null,
                membershipExpiry: expiry,
              })
            }
          >
            Create Member & Account
          </Button>
        </Stack>
      </Modal>
    </Stack>
  );
}
