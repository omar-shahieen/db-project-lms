import { Button, Paper, SimpleGrid, Stack, Text } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import type { MemberRecord, UserProfile } from '@library-lms/shared';
import { Link } from 'react-router';
import { PageHeader } from '../components/ui';
import { apiFetch } from '../lib/api';
import { useAuth } from '../lib/auth-context';
import { usePolicy } from '../lib/policy';

export function ProfilePage() {
  const { user } = useAuth();
  const policy = usePolicy();

  const profileQuery = useQuery({
    queryKey: ['profile', user?.userId],
    queryFn: () => apiFetch<UserProfile>('/api/auth/profile'),
  });
  // Only members have a membership record
  const memberQuery = useQuery({
    queryKey: ['member', user?.memberId],
    enabled: Boolean(user?.memberId),
    queryFn: () => apiFetch<MemberRecord>(`/api/members/${user!.memberId}`),
  });

  const profile = profileQuery.data;
  const member = memberQuery.data;

  const details: [string, string | number][] = profile
    ? [
        ['Name', profile.name],
        ['Email', profile.email],
        ['Role', profile.role],
      ]
    : [];
  if (member) {
    const expired = member.membershipExpiry < dayjs().format('YYYY-MM-DD');
    details.push(
      ['Member ID', member.memberId],
      ['Phone', member.phone ?? '—'],
      ['Member since', member.joinDate],
      ['Membership expires', `${member.membershipExpiry}${expired ? ' (expired)' : ''}`],
      ['Active loans', `${member.activeLoanCount} / ${policy?.maxActiveLoans ?? '…'}`],
      ['Unpaid fines', `${member.unpaidFineTotal.toFixed(2)} EGP`],
    );
  } else if (profile && !user?.memberId) {
    details.push(
      ['Job title', profile.jobTitle ?? '—'],
      ['Account created', dayjs(profile.createdAt).format('YYYY-MM-DD')],
    );
  }

  return (
    <Stack>
      <PageHeader title="Profile">
        <Button component={Link} to="/change-password" variant="light">
          Change password
        </Button>
      </PageHeader>
      {profileQuery.isError || memberQuery.isError ? (
        <Text>Unable to load your profile.</Text>
      ) : (
        <Paper withBorder p="lg">
          <SimpleGrid cols={{ base: 1, xs: 2 }}>
            {details.map(([label, value]) => (
              <div key={label}>
                <Text size="sm" c="dimmed">
                  {label}
                </Text>
                <Text fw={600}>{value}</Text>
              </div>
            ))}
          </SimpleGrid>
        </Paper>
      )}
    </Stack>
  );
}
