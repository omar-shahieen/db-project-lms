import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import {
  Alert,
  Badge,
  Box,
  Button,
  Container,
  Divider,
  Grid,
  Group,
  Paper,
  PasswordInput,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
  Title,
} from '@mantine/core';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema, type AuthUser, type FeaturedBook, type LoginDto } from '@library-lms/shared';
import {
  BookOpen,
  Library,
  Lock,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useNavigate } from 'react-router';
import { BookCover } from '../components/BookCover';
import { ApiError, apiFetch } from '../lib/api';
import { useLibraryName } from '../lib/library';
import { homeForRole } from '../lib/roles';
import { useAuth } from '../lib/auth-context';
import { ColorSchemeToggle } from '../components/ColorSchemeToggle';

export function LoginPage() {
  const navigate = useNavigate();
  const libraryName = useLibraryName();
  const featuredQuery = useQuery({
    queryKey: ['books', 'featured'],
    queryFn: () => apiFetch<FeaturedBook[]>('/api/books/featured'),
  });
  const { refetchUser } = useAuth();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isLocked, setIsLocked] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginDto>({
    resolver: zodResolver(loginSchema),
  });

  const fillDemoAccount = (email: string) => {
    setValue('email', email, { shouldValidate: true });
    setValue('password', 'Library@2026', { shouldValidate: true });
  };

  const onSubmit = async (values: LoginDto) => {
    setErrorMsg(null);
    setIsLocked(false);
    try {
      const res = await apiFetch<{ user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      await refetchUser();

      navigate(homeForRole(res.user.role));
    } catch (err) {
      if (err instanceof ApiError) {
        setIsLocked(err.status === 423);
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Unable to sign in. Please try again.');
      }
    }
  };

  return (
    <>
      <div style={{ position: 'fixed', top: 16, right: 16, zIndex: 20 }}>
        <ColorSchemeToggle />
      </div>
    <Container size="lg" py={{ base: 20, sm: 36, md: 64 }} px={{ base: 'sm', sm: 'md' }}>
      <Paper
        className="lms-card"
        style={{ overflow: 'hidden', borderRadius: 20 }}
      >
        <Grid gap={0}>
          {/* Left Showcase Panel */}
          <Grid.Col
            span={{ base: 12, md: 6 }}
            visibleFrom="md"
            style={{
              background:
                'var(--lms-hero)',
              color: 'var(--lms-hero-ink)',
              padding: '2.75rem',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <Stack gap="lg">
              <Group gap="sm">
                <ThemeIcon
                  size={42}
                  radius="md"
                  color="buckram.5"
                  variant="filled"
                >
                  <Library size={22} />
                </ThemeIcon>
                <div>
                  <Text fw={800} size="md">
                    {libraryName}
                  </Text>
                  <Text size="xs" style={{ opacity: 0.72 }}>
                    Digital Catalog & Circulation Platform
                  </Text>
                </div>
              </Group>

              <Box mt="md">
                <Badge
                  color="buckram.5"
                  variant="filled"
                  leftSection={<Sparkles size={11} />}
                  mb="xs"
                >
                  MODERN LIBRARY MANAGEMENT
                </Badge>
                <Title
                  order={2}
                  style={{
                    fontSize: '1.95rem',
                    lineHeight: 1.2,
                    letterSpacing: '-0.02em',
                  }}
                >
                  Discover, Borrow & Manage Collections Effortlessly.
                </Title>
                <Text
                  size="sm"
                  mt="sm"
                  style={{ opacity: 0.82, lineHeight: 1.6 }}
                >
                  Powered by PostgreSQL ACID transactions, real-time hold
                  queues, automated fine settlements, and executive circulation
                  telemetry.
                </Text>
              </Box>

              {/* Featured Book Cover Strip */}
              <Box mt="sm">
                <Text
                  size="xs"
                  fw={700}
                  tt="uppercase"
                  mb="xs"
                  style={{ opacity: 0.7, letterSpacing: '0.06em' }}
                >
                  Featured Collection Volumes
                </Text>
                <Group gap="sm">
                  {(featuredQuery.data ?? []).map((b) => (
                    <BookCover
                      key={b.isbn}
                      isbn={b.isbn}
                      title={b.title}
                      size="sm"
                    />
                  ))}
                </Group>
              </Box>
            </Stack>

            <Group gap="lg" mt="xl" style={{ opacity: 0.85 }}>
              <Group gap={6}>
                <ShieldCheck size={16} style={{ color: 'var(--lms-hero-accent)' }} />
                <Text size="xs">Role-Based Access</Text>
              </Group>
              <Group gap={6}>
                <BookOpen size={16} style={{ color: 'var(--lms-hero-accent)' }} />
                <Text size="xs">Real-Time Shelf Tracking</Text>
              </Group>
            </Group>
          </Grid.Col>

          {/* Right Sign-In Form */}
          <Grid.Col
            span={{ base: 12, md: 6 }}
            p={{ base: 'md', sm: 'xl', md: '2.75rem' }}
          >
            <Stack gap="md">
              <div>
                <span className="lms-spine-label">
                  {libraryName}
                </span>
                <Title order={2} mt="xs">
                  Library Portal Sign In
                </Title>
                <Text size="sm" c="dimmed">
                  Enter your library credentials to access the catalog or
                  circulation desk.
                </Text>
              </div>

              {errorMsg && (
                <Alert
                  color={isLocked ? 'crimson' : 'red'}
                  title={isLocked ? 'Account Locked' : 'Sign-in Failed'}
                  variant="light"
                >
                  {errorMsg}
                </Alert>
              )}

              <form onSubmit={handleSubmit(onSubmit)} noValidate>
                <Stack gap="sm">
                  <TextInput
                    label="Email Address"
                    placeholder="member@example.com"
                    error={errors.email?.message}
                    {...register('email')}
                  />
                  <PasswordInput
                    label="Password"
                    placeholder="Your password"
                    error={errors.password?.message}
                    {...register('password')}
                  />
                  <Button
                    type="submit"
                    color="buckram"
                    size="md"
                    loading={isSubmitting}
                    fullWidth
                    mt="xs"
                    leftSection={<Lock size={16} />}
                  >
                    Sign in
                  </Button>
                </Stack>
              </form>

              <Divider label="Quick Demo Access" labelPosition="center" />

              <div className="lms-due-slip">
                <Group justify="space-between" mb={8}>
                  <Text size="xs" fw={700}>
                    Demo Accounts (Password: Library@2026)
                  </Text>
                  <Badge size="xs" variant="light" color="buckram">
                    Click to Fill
                  </Badge>
                </Group>

                <Group gap="xs" mb="xs">
                  <Button
                    size="compact-xs"
                    variant="light"
                    color="crimson"
                    leftSection={<ShieldCheck size={12} />}
                    onClick={() => fillDemoAccount('admin@library.edu')}
                  >
                    Admin
                  </Button>
                  <Button
                    size="compact-xs"
                    variant="light"
                    color="royal"
                    leftSection={<UserCheck size={12} />}
                    onClick={() => fillDemoAccount('amira.staff@library.edu')}
                  >
                    Staff
                  </Button>
                  <Button
                    size="compact-xs"
                    variant="light"
                    color="buckram"
                    leftSection={<BookOpen size={12} />}
                    onClick={() => fillDemoAccount('nadia.hassan@example.com')}
                  >
                    Member
                  </Button>
                </Group>

                <Text size="xs">Admin: admin@library.edu</Text>
                <Text size="xs">Staff: amira.staff@library.edu</Text>
                <Text size="xs">Member: nadia.hassan@example.com</Text>
              </div>
            </Stack>
          </Grid.Col>
        </Grid>
      </Paper>
    </Container>
    </>
  );
}
