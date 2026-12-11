import { AppShell, Burger, Button, Container, Group, Image, NavLink, Text } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import type { AccountRole } from '@library-lms/shared';
import {
  ArrowLeftRight,
  BarChart3,
  BookMarked,
  BookOpen,
  CalendarClock,
  CreditCard,
  Library,
  LogOut,
  ShieldCheck,
  UserCircle,
  Users,
} from 'lucide-react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../lib/auth-context';
import { useLibraryName } from '../lib/library';

const ALL: AccountRole[] = ['member', 'staff', 'admin'];
const STAFF: AccountRole[] = ['staff', 'admin'];

const NAV_ITEMS = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: BarChart3, roles: ['admin'] },
  { to: '/staff/desk', label: 'Circulation', icon: ArrowLeftRight, roles: STAFF },
  { to: '/catalog', label: 'Catalog', icon: Library, roles: ALL },
  { to: '/staff/catalog', label: 'Manage Books', icon: BookOpen, roles: STAFF },
  { to: '/staff/members', label: 'Members', icon: Users, roles: STAFF },
  { to: '/staff/fines', label: 'Fines', icon: CreditCard, roles: STAFF },
  { to: '/staff/reports', label: 'Reports', icon: BarChart3, roles: ['staff'] },
  { to: '/admin/staff-accounts', label: 'Staff Accounts', icon: ShieldCheck, roles: ['admin'] },
  { to: '/my-loans', label: 'My Loans', icon: BookMarked, roles: ['member'] },
  { to: '/my-reservations', label: 'My Holds', icon: CalendarClock, roles: ['member'] },
  { to: '/profile', label: 'Profile', icon: UserCircle, roles: ALL },
];

export function AppShellLayout() {
  const { user, logout } = useAuth();
  const libraryName = useLibraryName();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [opened, { toggle, close }] = useDisclosure();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const links = NAV_ITEMS.filter((item) => user && (item.roles as string[]).includes(user.role));
  // A book page belongs to the catalog section
  const activePath = pathname.startsWith('/books/') ? '/catalog' : pathname;

  return (
    <AppShell
      header={{ height: 56 }}
      navbar={{ width: 220, breakpoint: 'sm', collapsed: { mobile: !opened } }}
      padding="md"
    >
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between" wrap="nowrap">
          <Group gap="sm" wrap="nowrap" miw={0}>
            <Burger
              opened={opened}
              onClick={toggle}
              hiddenFrom="sm"
              size="sm"
              aria-label="Toggle navigation"
            />
            <Image src="/logo.png" alt="" w={44} h={44} />
            <Text fw={700} truncate>
              {libraryName}
            </Text>
          </Group>
          {user && (
            <Group gap="sm" wrap="nowrap">
              <Text size="sm" c="dimmed" visibleFrom="sm">
                {user.displayName}
              </Text>
              <Button
                variant="subtle"
                color="gray"
                size="xs"
                leftSection={<LogOut size={14} />}
                onClick={handleLogout}
              >
                Sign out
              </Button>
            </Group>
          )}
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="sm">
        {links.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            component={Link}
            to={to}
            onClick={close}
            label={label}
            leftSection={<Icon size={18} />}
            active={activePath === to}
          />
        ))}
      </AppShell.Navbar>

      <AppShell.Main>
        <Container size="lg" px={0}>
          <Outlet />
        </Container>
      </AppShell.Main>
    </AppShell>
  );
}
