import { useState } from 'react';
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Grid,
  Group,
  Modal,
  Paper,
  Progress,
  Stack,
  Table,
  Text,
  TextInput,
  ThemeIcon,
  Title,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CreateMemberDto, MemberRecord } from '@library-lms/shared';
import dayjs from 'dayjs';
import {
  KeyRound,
  Search,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { ApiError, apiFetch } from '../lib/api';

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

  const members = membersQuery.data ?? [];
  const today = dayjs().format('YYYY-MM-DD');
  const activeBorrowers = members.filter((m) => m.activeLoanCount > 0).length;

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end" wrap="wrap">
        <div>
          <Badge color="buckram" variant="light" mb={4}>
            PATRON DIRECTORY
          </Badge>
          <Title order={2}>Members</Title>
          <Text size="sm" c="dimmed">
            Register patrons, inspect active loan counts, and issue temporary
            password resets.
          </Text>
        </div>
        <Button
          color="buckram"
          leftSection={<UserPlus size={16} />}
          onClick={open}
        >
          Register Member
        </Button>
      </Group>

      {/* Patron Summary KPIs */}
      <Grid gap="md">
        <Grid.Col span={{ base: 12, sm: 6 }}>
          <Paper className="lms-kpi-card" p="md">
            <Group justify="space-between">
              <div>
                <Text size="xs" c="dimmed" fw={700} tt="uppercase">
                  Registered Members
                </Text>
                <Title order={3} mt={2}>
                  {members.length}
                </Title>
              </div>
              <ThemeIcon size={38} radius="md" variant="light" color="buckram">
                <Users size={20} />
              </ThemeIcon>
            </Group>
          </Paper>
        </Grid.Col>
        <Grid.Col span={{ base: 12, sm: 6 }}>
          <Paper className="lms-kpi-card" p="md">
            <Group justify="space-between">
              <div>
                <Text size="xs" c="dimmed" fw={700} tt="uppercase">
                  Patrons Holding Active Loans
                </Text>
                <Title order={3} mt={2}>
                  {activeBorrowers}
                </Title>
              </div>
              <ThemeIcon size={38} radius="md" variant="light" color="royal">
                <UserCheck size={20} />
              </ThemeIcon>
            </Group>
          </Paper>
        </Grid.Col>
      </Grid>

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

      <Paper className="lms-card" p={{ base: 'sm', sm: 'lg' }}>
        <TextInput
          placeholder="Filter by name, email, or phone..."
          leftSection={<Search size={16} />}
          value={search}
          onChange={(e) => setSearch(e.currentTarget.value)}
          mb="md"
        />

        <Table.ScrollContainer minWidth={680}>
          <Table striped highlightOnHover verticalSpacing="sm">
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Member</Table.Th>
              <Table.Th>Email</Table.Th>
              <Table.Th>Expiry</Table.Th>
              <Table.Th>Active Loans</Table.Th>
              <Table.Th>Unpaid Fines</Table.Th>
              <Table.Th>Action</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {members.map((m) => {
              const isExpired = m.membershipExpiry < today;
              return (
                <Table.Tr key={m.memberId}>
                  <Table.Td>
                    <Group gap="sm" wrap="nowrap">
                      <Avatar
                        size={32}
                        radius="xl"
                        color={isExpired ? 'crimson' : 'buckram'}
                      >
                        {m.name
                          .split(' ')
                          .map((n) => n[0])
                          .join('')
                          .slice(0, 2)}
                      </Avatar>
                      <div>
                        <Text fw={600} size="sm">
                          {m.name}
                        </Text>
                        {m.phone && (
                          <Text size="xs" c="dimmed">
                            {m.phone}
                          </Text>
                        )}
                      </div>
                    </Group>
                  </Table.Td>
                  <Table.Td>{m.email}</Table.Td>
                  <Table.Td>
                    <Group gap={6}>
                      <Text ff="monospace" size="xs">
                        {m.membershipExpiry}
                      </Text>
                      {isExpired && (
                        <Badge size="xs" color="crimson" variant="light">
                          Expired
                        </Badge>
                      )}
                    </Group>
                  </Table.Td>
                  <Table.Td w={140}>
                    <Text size="xs" fw={600} mb={3}>
                      {m.activeLoanCount} / 5
                    </Text>
                    <Progress
                      value={(m.activeLoanCount / 5) * 100}
                      color={m.activeLoanCount >= 5 ? 'crimson' : 'buckram'}
                      size="xs"
                      radius="xl"
                    />
                  </Table.Td>
                  <Table.Td>
                    <Text
                      fw={m.unpaidFineTotal > 0 ? 700 : 500}
                      c={m.unpaidFineTotal > 0 ? 'crimson.6' : undefined}
                      size="sm"
                    >
                      {m.unpaidFineTotal.toFixed(2)} EGP
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Button
                      size="xs"
                      variant="light"
                      color="gray"
                      leftSection={<KeyRound size={13} />}
                      loading={resetMutation.isPending}
                      onClick={() => resetMutation.mutate(m.memberId)}
                    >
                      Reset Password
                    </Button>
                  </Table.Td>
                </Table.Tr>
              );
            })}
          </Table.Tbody>
        </Table>
        </Table.ScrollContainer>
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
