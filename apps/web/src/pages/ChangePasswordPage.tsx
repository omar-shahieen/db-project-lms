import { useState } from 'react';
import { Alert, Button, Container, Paper, PasswordInput, Stack, Title } from '@mantine/core';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { changePasswordSchema, LIMITS, type ChangePasswordDto } from '@library-lms/shared';
import { useNavigate } from 'react-router';
import { apiFetch } from '../lib/api';
import { useAuth } from '../lib/auth-context';
import { homeForRole } from '../lib/roles';

export function ChangePasswordPage() {
  const navigate = useNavigate();
  const { user, refetchUser } = useAuth();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordDto>({ resolver: zodResolver(changePasswordSchema) });

  const onSubmit = async (values: ChangePasswordDto) => {
    setErrorMsg(null);
    try {
      await apiFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify(values),
      });
      await refetchUser();
      navigate(user ? homeForRole(user.role) : '/login');
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  };

  return (
    <Container size={420} py={48}>
      <Paper withBorder p="xl">
        <Stack>
          <Title order={2}>Change Password</Title>
          {errorMsg && <Alert color="crimson">{errorMsg}</Alert>}
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <Stack gap="sm">
              <PasswordInput
                label="Current Password"
                error={errors.currentPassword?.message}
                {...register('currentPassword')}
              />
              <PasswordInput
                label="New Password"
                description={`Minimum ${LIMITS.passwordMinLength} characters`}
                error={errors.newPassword?.message}
                {...register('newPassword')}
              />
              <Button type="submit" loading={isSubmitting}>
                Save
              </Button>
            </Stack>
          </form>
        </Stack>
      </Paper>
    </Container>
  );
}
