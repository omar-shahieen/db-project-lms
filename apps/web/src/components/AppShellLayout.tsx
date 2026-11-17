import {
  Anchor,
  AppShell,
  Badge,
  Button,
  Container,
  Group,
  Text,
  Title,
} from '@mantine/core';
import { Link, Outlet, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../lib/auth-context';

export function AppShellLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navLinks: { to: string; label: string }[] = [];
  if (user?.role === 'member') {
    navLinks.push(
      { to: '/catalog', label: 'Catalog' },
      { to: '/my-loans', label: 'My Loans' },
      { to: '/my-reservations', label: 'My Holds' },
      { to: '/profile', label: 'Profile' },
    );
  } else if (user?.role === 'staff') {
    navLinks.push(
      { to: '/staff/desk', label: 'Circulation Desk' },
      { to: '/staff/catalog', label: 'Catalog' },
      { to: '/staff/members', label: 'Members' },
      { to: '/staff/fines', label: 'Fines' },
      { to: '/staff/reports', label: 'Reports' },
    );
  } else if (user?.role === 'admin') {
    navLinks.push(
      { to: '/admin/dashboard', label: 'Dashboard' },
      { to: '/staff/desk', label: 'Circulation Desk' },
      { to: '/staff/catalog', label: 'Catalog' },
      { to: '/staff/members', label: 'Members' },
      { to: '/staff/fines', label: 'Fines' },
      { to: '/admin/reports', label: 'Reports' },
      { to: '/admin/staff-accounts', label: 'Staff Accounts' },
    );
  }

  return (
    <AppShell header={{ height: 64 }} padding="md">
      <AppShell.Header
        style={{
          backgroundColor: 'var(--lms-paper)',
          borderBottom: '1px solid var(--lms-ink)',
        }}
      >
        <Container size="xl" h="100%">
          <Group justify="space-between" h="100%" wrap="nowrap">
            <Group gap="lg">
              <Group gap="xs">
                <span className="lms-spine-label">LMS</span>
                <Title order={4} style={{ color: 'var(--lms-ink)' }}>
                  Alexandria Municipal Library
                </Title>
              </Group>

              <Group gap="md" visibleFrom="sm">
                {navLinks.map((item) => {
                  const active = location.pathname === item.to;
                  return (
                    <Anchor
                      key={item.to}
                      component={Link}
                      to={item.to}
                      fw={active ? 700 : 500}
                      c={active ? 'buckram.6' : 'dark.8'}
                      underline={active ? 'always' : 'hover'}
                      size="sm"
                    >
                      {item.label}
                    </Anchor>
                  );
                })}
              </Group>
            </Group>

            {user && (
              <Group gap="sm">
                <Text size="sm" fw={500} visibleFrom="md">
                  {user.displayName}
                </Text>
                <Badge variant="light" color="buckram" radius="xs">
                  {user.role.toUpperCase()}
                </Badge>
                <Button
                  variant="outline"
                  color="dark"
                  size="xs"
                  onClick={handleLogout}
                >
                  Sign out
                </Button>
              </Group>
            )}
          </Group>
        </Container>
      </AppShell.Header>

      <AppShell.Main>
        <Container size="xl" py="md">
          <Outlet />
        </Container>
      </AppShell.Main>
    </AppShell>
  );
}
