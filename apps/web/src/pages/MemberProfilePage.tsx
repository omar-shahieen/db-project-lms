import { Button, Group, Paper, Stack, Text, Title } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import type { MemberRecord } from '@library-lms/shared';
import { Link } from 'react-router';
import { apiFetch } from '../lib/api';
import { useAuth } from '../lib/auth-context';

export function MemberProfilePage() {
  const { user } = useAuth();

  const memberQuery = useQuery({
    queryKey: ['member', user?.memberId],
    enabled: Boolean(user?.memberId),
    queryFn: () => apiFetch<MemberRecord>(`/api/members/${user!.memberId}`),
  });

  const m = memberQuery.data;

  return (
    <Stack gap="md">
      <Title order={2}>Member Profile</Title>
      {m ? (
        <Paper className="lms-card" p="lg" radius="xs">
          <Stack gap="sm">
            <Group justify="space-between">
              <div>
                <Title order={3}>{m.name}</Title>
                <Text size="sm" c="dimmed">
                  {m.email} · {m.phone ?? 'No phone on file'}
                </Text>
              </div>
              <Button
                component={Link}
                to="/change-password"
                variant="outline"
                color="dark"
                size="xs"
              >
                Change password
              </Button>
            </Group>

            <div className="lms-due-slip">
              <Text size="sm">
                Join Date: {m.joinDate} | Membership Expires: {m.membershipExpiry}
              </Text>
              <Text size="sm">
                Active Loans: {m.activeLoanCount} / 5 | Unpaid Fines:{' '}
                {m.unpaidFineTotal.toFixed(2)} EGP
              </Text>
            </div>
          </Stack>
        </Paper>
      ) : (
        <Text>Loading profile...</Text>
      )}
    </Stack>
  );
}
