import {
  ActionIcon,
  AppShell,
  Avatar,
  Badge,
  Burger,
  Button,
  Container,
  Group,
  NavLink,
  Stack,
  Text,
  ThemeIcon,
  Title,
  Tooltip,
} from '@mantine/core';
import { useDisclosure, useLocalStorage, useMediaQuery } from '@mantine/hooks';
import {
  ArrowLeftRight,
  BarChart3,
  BookMarked,
  BookOpen,
  CalendarClock,
  CreditCard,
  LayoutDashboard,
  Library,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  UserCircle,
  Users,
} from 'lucide-react';
import type React from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router';
import { useAuth } from '../lib/auth-context';
import { useLibraryName } from '../lib/library';
import { ColorSchemeToggle } from './ColorSchemeToggle';

interface NavItem {
  to: string;
  label: string;
  description: string;
  icon: React.ReactNode;
}

export function AppShellLayout() {
  const libraryName = useLibraryName();
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [opened, { toggle, close }] = useDisclosure();
  const [collapsed, setCollapsed] = useLocalStorage<boolean>({
    key: 'lms-sidebar-collapsed',
    defaultValue: false,
    getInitialValueInEffect: false,
  });
  // The icon rail only applies on desktop; the mobile drawer always shows full labels.
  const isDesktop = useMediaQuery('(min-width: 48em)', true, {
    getInitialValueInEffect: false,
  });
  const mini = collapsed && isDesktop;
  const sidebarLabel = collapsed ? 'Expand sidebar' : 'Collapse sidebar';

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const navLinks: NavItem[] = [];
  if (user?.role === 'member') {
    navLinks.push(
      {
        to: '/catalog',
        label: 'Book Catalog',
        description: 'Browse & reserve books',
        icon: <BookOpen size={18} />,
      },
      {
        to: '/my-loans',
        label: 'My Loans & Fines',
        description: 'Active borrows & renewals',
        icon: <BookMarked size={18} />,
      },
      {
        to: '/my-reservations',
        label: 'My Holds',
        description: 'Pickup queue status',
        icon: <CalendarClock size={18} />,
      },
      {
        to: '/profile',
        label: 'Member Profile',
        description: 'Digital library card',
        icon: <UserCircle size={18} />,
      },
    );
  } else if (user?.role === 'staff') {
    navLinks.push(
      {
        to: '/staff/desk',
        label: 'Circulation Desk',
        description: 'Issue & return copies',
        icon: <ArrowLeftRight size={18} />,
      },
      {
        to: '/staff/catalog',
        label: 'Catalog Inventory',
        description: 'Manage titles & copies',
        icon: <BookOpen size={18} />,
      },
      {
        to: '/catalog',
        label: 'Public Catalog View',
        description: 'Visual cover gallery',
        icon: <Library size={18} />,
      },
      {
        to: '/staff/members',
        label: 'Patrons & Members',
        description: 'Directory & registration',
        icon: <Users size={18} />,
      },
      {
        to: '/staff/fines',
        label: 'Fines & Settlements',
        description: 'Collect overdue fees',
        icon: <CreditCard size={18} />,
      },
      {
        to: '/staff/reports',
        label: 'Operational Reports',
        description: 'Live overdue analytics',
        icon: <BarChart3 size={18} />,
      },
    );
  } else if (user?.role === 'admin') {
    navLinks.push(
      {
        to: '/admin/dashboard',
        label: 'Executive Dashboard',
        description: 'KPIs & collection insights',
        icon: <LayoutDashboard size={18} />,
      },
      {
        to: '/staff/desk',
        label: 'Circulation Desk',
        description: 'Issue & return copies',
        icon: <ArrowLeftRight size={18} />,
      },
      {
        to: '/staff/catalog',
        label: 'Catalog Management',
        description: 'Manage books & inventory',
        icon: <BookOpen size={18} />,
      },
      {
        to: '/catalog',
        label: 'Discovery Gallery',
        description: 'Visual book showcase',
        icon: <Library size={18} />,
      },
      {
        to: '/staff/members',
        label: 'Member Directory',
        description: 'Patron accounts & loans',
        icon: <Users size={18} />,
      },
      {
        to: '/staff/fines',
        label: 'Fines & Waivers',
        description: 'Financial settlements',
        icon: <CreditCard size={18} />,
      },
      {
        to: '/admin/staff-accounts',
        label: 'Staff & RBAC',
        description: 'Role & access control',
        icon: <ShieldCheck size={18} />,
      },
    );
  }

  const initials = (user?.displayName ?? 'U')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <AppShell
      header={{ height: 64 }}
      navbar={{
        width: { base: 268, sm: collapsed ? 76 : 268 },
        breakpoint: 'sm',
        collapsed: { mobile: !opened },
      }}
      padding={{ base: 'sm', sm: 'lg' }}
    >
      <AppShell.Header className="lms-header">
        <Group
          justify="space-between"
          h="100%"
          px={{ base: 'sm', sm: 'lg' }}
          wrap="nowrap"
          gap="xs"
        >
          <Group gap="xs" wrap="nowrap" style={{ minWidth: 0 }}>
            <Burger
              opened={opened}
              onClick={toggle}
              hiddenFrom="sm"
              size="sm"
              aria-label="Toggle navigation"
            />
            <Tooltip label={sidebarLabel} withArrow>
              <ActionIcon
                variant="subtle"
                color="gray"
                size="lg"
                radius="md"
                visibleFrom="sm"
                aria-label={sidebarLabel}
                aria-expanded={!collapsed}
                onClick={() => setCollapsed((c) => !c)}
              >
                {collapsed ? <PanelLeftOpen size={19} /> : <PanelLeftClose size={19} />}
              </ActionIcon>
            </Tooltip>
            <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
              <ThemeIcon
                size={36}
                radius="md"
                variant="gradient"
                gradient={{ from: 'buckram.6', to: 'buckram.8', deg: 135 }}
                style={{ flexShrink: 0 }}
              >
                <Library size={19} />
              </ThemeIcon>
              <div style={{ minWidth: 0 }}>
                <Title
                  order={4}
                  lineClamp={1}
                  style={{
                    letterSpacing: '-0.02em',
                    fontSize: 'clamp(0.95rem, 2vw, 1.1rem)',
                  }}
                >
                  {libraryName}
                </Title>
              </div>
            </Group>
          </Group>

          {user && (
            <Group gap="xs" wrap="nowrap" style={{ flexShrink: 0 }}>
              <Group
                gap="xs"
                visibleFrom="sm"
                px="sm"
                py={5}
                className="lms-user-pill"
              >
                <Avatar size={26} radius="xl" color="buckram" variant="filled">
                  {initials}
                </Avatar>
                <Text size="sm" fw={600}>
                  {user.displayName}
                </Text>
                <Badge
                  variant="light"
                  color={
                    user.role === 'admin'
                      ? 'crimson'
                      : user.role === 'staff'
                        ? 'royal'
                        : 'buckram'
                  }
                  size="sm"
                >
                  {user.role.toUpperCase()}
                </Badge>
              </Group>

              <ColorSchemeToggle />
              <Button
                variant="default"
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

      <AppShell.Navbar
        p={mini ? 'xs' : 'md'}
        className="lms-navbar"
        data-mini={mini || undefined}
      >
        <Stack justify="space-between" h="100%">
          <Stack gap={4}>
            {user && !mini && (
              <Group
                hiddenFrom="sm"
                gap="xs"
                p="sm"
                mb="xs"
                className="lms-user-panel"
              >
                <Avatar size={30} radius="xl" color="buckram" variant="filled">
                  {initials}
                </Avatar>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <Text size="sm" fw={600} lineClamp={1}>
                    {user.displayName}
                  </Text>
                  <Badge
                    variant="light"
                    color={
                      user.role === 'admin'
                        ? 'crimson'
                        : user.role === 'staff'
                          ? 'royal'
                          : 'buckram'
                    }
                    size="xs"
                  >
                    {user.role.toUpperCase()}
                  </Badge>
                </div>
              </Group>
            )}
            {!mini && (
              <Text
                size="xs"
                fw={700}
                tt="uppercase"
                c="dimmed"
                px="sm"
                mb={4}
                style={{ letterSpacing: '0.06em' }}
              >
                Workspace Navigation
              </Text>
            )}
            {navLinks.map((item) => {
              const active =
                location.pathname === item.to ||
                (item.to === '/catalog' &&
                  location.pathname.startsWith('/books/'));
              const link = (
                <NavLink
                  key={item.to}
                  component={Link}
                  to={item.to}
                  onClick={close}
                  label={mini ? undefined : item.label}
                  description={mini ? undefined : item.description}
                  leftSection={item.icon}
                  active={active}
                  color="buckram"
                  variant="light"
                  className="lms-nav-link"
                  aria-label={mini ? item.label : undefined}
                  style={{ fontWeight: active ? 700 : 500 }}
                />
              );
              return mini ? (
                <Tooltip
                  key={item.to}
                  label={item.label}
                  position="right"
                  withArrow
                  offset={12}
                >
                  {link}
                </Tooltip>
              ) : (
                link
              );
            })}
          </Stack>
          {!mini && (
            <Text size="xs" c="dimmed" px="sm" pb={4}>
              {libraryName}
            </Text>
          )}
        </Stack>
      </AppShell.Navbar>

      <AppShell.Main>
        <Container size="xl" py="xs" key={location.pathname} className="lms-page">
          <Outlet />
        </Container>
      </AppShell.Main>
    </AppShell>
  );
}
