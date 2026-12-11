import { Button, Paper, SimpleGrid, Stack, Text } from '@mantine/core';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import type { UserProfile } from '@library-lms/shared';
import { Link } from 'react-router';
import { PageHeader } from '../components/ui';
import { apiFetch } from '../lib/api';
import { MemberProfilePage } from './MemberProfilePage';
import { useAuth } from '../lib/auth-context';

export function ProfilePage() {
  const { user } = useAuth();
  // Members get their library card; staff and admins see their account details
  return user?.memberId ? <MemberProfilePage /> : <StaffProfile />;
}

function StaffProfile() {
  const { user } = useAuth();
  const profileQuery = useQuery({
    queryKey: ['profile', user?.userId],
    queryFn: () => apiFetch<UserProfile>('/api/auth/profile'),
  });
  const profile = profileQuery.data;
  const details: [string, string][] = profile
    ? [
        ['Name', profile.name],
        ['Email', profile.email],
        ['Role', profile.role],
        ['Job title', profile.jobTitle ?? '—'],
        ['Account created', dayjs(profile.createdAt).format('YYYY-MM-DD')],
      ]
    : [];

  return (
    <Stack>
      <PageHeader title="Profile">
        <Button component={Link} to="/change-password" variant="light">
          Change password
        </Button>
      </PageHeader>
      {profileQuery.isError ? (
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
