import { useState } from 'react';
import {
  Alert,
  Button,
  Container,
  Paper,
  PasswordInput,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema, type AuthUser, type LoginDto } from '@library-lms/shared';
import { useNavigate } from 'react-router';
import { ApiError, apiFetch } from '../lib/api';
import { useAuth } from '../lib/auth-context';

export function LoginPage() {
  const navigate = useNavigate();
  const { refetchUser } = useAuth();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isLocked, setIsLocked] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginDto>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginDto) => {
    setErrorMsg(null);
    setIsLocked(false);
    try {
      const res = await apiFetch<{ user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      await refetchUser();

      if (res.user.mustChangePassword) {
        navigate('/change-password');
        return;
      }

      if (res.user.role === 'admin') navigate('/admin/dashboard');
      else if (res.user.role === 'staff') navigate('/staff/desk');
      else navigate('/catalog');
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
    <Container size={440} py={80}>
      <Paper className="lms-card" p="xl" radius="xs">
        <Stack gap="md">
          <div>
            <span className="lms-spine-label">ALEXANDRIA MUNICIPAL LIBRARY</span>
            <Title order={2} mt="xs">
              Library Portal Sign In
            </Title>
            <Text size="sm" c="dimmed">
              Enter your library credentials to access the catalog or circulation desk.
            </Text>
          </div>

          {errorMsg && (
            <Alert
              color={isLocked ? 'crimson' : 'red'}
              title={isLocked ? 'Account Locked' : 'Sign-in Failed'}
              variant="outline"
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
                loading={isSubmitting}
                fullWidth
                mt="xs"
              >
                Sign in
              </Button>
            </Stack>
          </form>

          <div className="lms-due-slip">
            <Text size="xs" fw={600}>
              Demo Accounts (Password: Library@2026)
            </Text>
            <Text size="xs">Admin: admin@library.edu</Text>
            <Text size="xs">Staff: amira.staff@library.edu</Text>
            <Text size="xs">Member: nadia.hassan@example.com</Text>
          </div>
        </Stack>
      </Paper>
    </Container>
  );
}
