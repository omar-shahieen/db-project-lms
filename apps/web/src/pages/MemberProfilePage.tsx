import {
  Avatar,
  Badge,
  Box,
  Button,
  Divider,
  Grid,
  Group,
  Paper,
  Progress,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import type { MemberRecord } from '@library-lms/shared';
import {
  Calendar,
  KeyRound,
  Library,
  Mail,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { Link } from 'react-router';
import { apiFetch } from '../lib/api';
import { useLibraryName } from '../lib/library';
import { usePolicy } from '../lib/policy';
import { useAuth } from '../lib/auth-context';

export function MemberProfilePage() {
  const { user } = useAuth();
  const libraryName = useLibraryName();
  const maxLoans = usePolicy()?.maxActiveLoans;

  const memberQuery = useQuery({
    queryKey: ['member', user?.memberId],
    enabled: Boolean(user?.memberId),
    queryFn: () => apiFetch<MemberRecord>(`/api/members/${user!.memberId}`),
  });

  const m = memberQuery.data;

  return (
    <Stack gap="lg">
      <Title order={2}>Member Profile & Digital Library Card</Title>
      {m ? (
        <Grid gap="lg">
          <Grid.Col span={{ base: 12, md: 7 }}>
            <Paper className="lms-card" p="xl">
              <Stack gap="md">
                <Group justify="space-between" align="flex-start">
                  <Group gap="md">
                    <Avatar
                      size={64}
                      radius="xl"
                      color="buckram"
                      variant="filled"
                    >
                      {m.name
                        .split(' ')
                        .map((n) => n[0])
                        .join('')
                        .slice(0, 2)}
                    </Avatar>
                    <div>
                      <Group gap="xs">
                        <Title order={3}>{m.name}</Title>
                        <Badge color="buckram" variant="light">
                          Active Patron
                        </Badge>
                      </Group>
                      <Text size="sm" c="dimmed">
                        Patron ID #{String(m.memberId).padStart(5, '0')}
                      </Text>
                    </div>
                  </Group>

                  <Button
                    component={Link}
                    to="/change-password"
                    variant="light"
                    color="buckram"
                    size="xs"
                    leftSection={<KeyRound size={14} />}
                  >
                    Change password
                  </Button>
                </Group>

                <Divider />

                <Grid gap="md">
                  <Grid.Col span={{ base: 12, xs: 6 }}>
                    <Group gap="xs" wrap="nowrap">
                      <Mail size={15} style={{ color: 'var(--lms-muted)' }} />
                      <div style={{ minWidth: 0 }}>
                        <Text size="xs" c="dimmed">
                          Email Address
                        </Text>
                        <Text size="sm" fw={600} truncate="end">
                          {m.email}
                        </Text>
                      </div>
                    </Group>
                  </Grid.Col>
                  <Grid.Col span={{ base: 12, xs: 6 }}>
                    <Group gap="xs" wrap="nowrap">
                      <Phone size={15} style={{ color: 'var(--lms-muted)' }} />
                      <div>
                        <Text size="xs" c="dimmed">
                          Phone Number
                        </Text>
                        <Text size="sm" fw={600}>
                          {m.phone ?? 'No phone on file'}
                        </Text>
                      </div>
                    </Group>
                  </Grid.Col>
                  <Grid.Col span={{ base: 12, xs: 6 }}>
                    <Group gap="xs" wrap="nowrap">
                      <Calendar size={15} style={{ color: 'var(--lms-muted)' }} />
                      <div>
                        <Text size="xs" c="dimmed">
                          Member Since
                        </Text>
                        <Text size="sm" fw={600} ff="monospace">
                          {m.joinDate}
                        </Text>
                      </div>
                    </Group>
                  </Grid.Col>
                  <Grid.Col span={{ base: 12, xs: 6 }}>
                    <Group gap="xs" wrap="nowrap">
                      <ShieldCheck size={15} style={{ color: 'var(--lms-green)' }} />
                      <div>
                        <Text size="xs" c="dimmed">
                          Membership Expires
                        </Text>
                        <Text size="sm" fw={600} ff="monospace">
                          {m.membershipExpiry}
                        </Text>
                      </div>
                    </Group>
                  </Grid.Col>
                </Grid>

                <div className="lms-due-slip">
                  <Text size="sm">
                    Join Date: {m.joinDate} | Membership Expires:{' '}
                    {m.membershipExpiry}
                  </Text>
                  <Text size="sm" fw={600} mt={4}>
                    Active Loans: {m.activeLoanCount} / {maxLoans ?? '…'} | Unpaid Fines:{' '}
                    {m.unpaidFineTotal.toFixed(2)} EGP
                  </Text>
                  <Progress
                    value={(m.activeLoanCount / (maxLoans ?? Infinity)) * 100}
                    color="buckram"
                    size="sm"
                    radius="xl"
                    mt={8}
                  />
                </div>
              </Stack>
            </Paper>
          </Grid.Col>

          {/* Digital Library Pass Card */}
          <Grid.Col span={{ base: 12, md: 5 }}>
            <Box
              p="xl"
              style={{
                background:
                  'var(--lms-hero)',
                color: 'var(--lms-hero-ink)',
                borderRadius: 18,
                boxShadow: 'var(--lms-shadow-lg)',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
              }}
            >
              <Group justify="space-between">
                <Group gap="xs">
                  <Library size={20} style={{ color: 'var(--lms-hero-accent)' }} />
                  <Text fw={700} size="sm">
                    {libraryName.toUpperCase()}
                  </Text>
                </Group>
                <Badge color="buckram.5" variant="filled">
                  READER PASS
                </Badge>
              </Group>

              <Box my="lg">
                <Text size="xs" style={{ opacity: 0.7 }}>
                  CARDHOLDER
                </Text>
                <Title order={3} style={{ letterSpacing: '0.02em' }}>
                  {m.name.toUpperCase()}
                </Title>
                <Text
                  ff="monospace"
                  size="sm"
                  mt={4}
                  style={{ opacity: 0.85, letterSpacing: '0.12em' }}
                >
                  MEMBER {String(m.memberId).padStart(6, '0')}
                </Text>
              </Box>

              <Group justify="space-between">
                <div>
                  <Text size="xs" style={{ opacity: 0.7 }}>
                    VALID THRU
                  </Text>
                  <Text ff="monospace" size="xs" fw={700}>
                    {m.membershipExpiry}
                  </Text>
                </div>
                <div>
                  <Text size="xs" style={{ opacity: 0.7 }}>
                    BORROW PRIVILEGE
                  </Text>
                  <Text size="xs" fw={700}>
                    {maxLoans ?? '…'} Concurrent Volumes
                  </Text>
                </div>
              </Group>
            </Box>
          </Grid.Col>
        </Grid>
      ) : (
        <Text>Loading profile...</Text>
      )}
    </Stack>
  );
}
