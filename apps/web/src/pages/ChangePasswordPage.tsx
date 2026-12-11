import { useState } from 'react';
import {
  Alert,
  Button,
  Container,
  Paper,
  PasswordInput,
  Stack,
  Title,
} from '@mantine/core';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  changePasswordSchema,
  type ChangePasswordDto,
} from '@library-lms/shared';
import { useNavigate } from 'react-router';
import { ApiError, apiFetch } from '../lib/api';
import { useAuth } from '../lib/auth-context';
import { ColorSchemeToggle } from '../components/ColorSchemeToggle';

export function ChangePasswordPage() {
  const navigate = useNavigate();
  const { user, refetchUser } = useAuth();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordDto>({
    resolver: zodResolver(changePasswordSchema),
  });

  const onSubmit = async (values: ChangePasswordDto) => {
    setErrorMsg(null);
    try {
      await apiFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      await refetchUser();
      if (user?.role === 'admin') navigate('/admin/dashboard');
      else if (user?.role === 'staff') navigate('/staff/desk');
      else navigate('/catalog');
    } catch (err) {
      setErrorMsg(
        err instanceof ApiError ? err.message : 'Failed to update password.',
      );
    }
  };

  return (
    <>
      <div style={{ position: 'fixed', top: 16, right: 16, zIndex: 20 }}>
        <ColorSchemeToggle />
      </div>
    <Container size={440} py={60}>
      <Paper className="lms-card" p="xl" radius="xs">
        <Stack gap="md">
          <Title order={2}>Update Password</Title>
          {user?.mustChangePassword && (
            <Alert color="brass" variant="outline">
              You signed in with a temporary password. Please set a new password
              to continue.
            </Alert>
          )}
          {errorMsg && (
            <Alert color="crimson" variant="outline">
              {errorMsg}
            </Alert>
          )}
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <Stack gap="sm">
              <PasswordInput
                label="Current Password"
                error={errors.currentPassword?.message}
                {...register('currentPassword')}
              />
              <PasswordInput
                label="New Password"
                description="Minimum 8 characters"
                error={errors.newPassword?.message}
                {...register('newPassword')}
              />
              <Button type="submit" color="buckram" loading={isSubmitting}>
                Save New Password
              </Button>
            </Stack>
          </form>
        </Stack>
      </Paper>
    </Container>
    </>
  );
}
