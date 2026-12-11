import { useState, type FormEvent } from 'react';
import { Button, Modal, Select, Stack, Text } from '@mantine/core';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '../lib/api';
import { notifyError, notifySuccess } from '../lib/notify';

type StaffRole = 'staff' | 'admin';

interface Props {
  account: { userId: number; staffName: string; role: StaffRole };
  onClose: () => void;
}

/** Mounted only while open, so the form starts from the current role each time. */
export function ChangeRoleModal({ account, onClose }: Props) {
  const queryClient = useQueryClient();
  const [role, setRole] = useState<StaffRole>(account.role);

  const save = useMutation({
    mutationFn: () =>
      apiFetch(`/api/admin/accounts/${account.userId}`, {
        method: 'PATCH',
        body: JSON.stringify({ role }),
      }),
    onSuccess: () => {
      notifySuccess('Role updated');
      queryClient.invalidateQueries({ queryKey: ['admin', 'accounts'] });
      onClose();
    },
    onError: notifyError,
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate();
  };

  return (
    <Modal opened onClose={onClose} title="Change role">
      <form onSubmit={submit}>
        <Stack gap="sm">
          <Text size="sm">
            Role of <strong>{account.staffName}</strong>
          </Text>
          <Select
            label="Role"
            allowDeselect={false}
            data={[
              { value: 'staff', label: 'Staff' },
              { value: 'admin', label: 'Admin' },
            ]}
            value={role}
            onChange={(value) => value && setRole(value as StaffRole)}
          />
          <Button type="submit" loading={save.isPending} disabled={role === account.role}>
            Save
          </Button>
        </Stack>
      </form>
    </Modal>
  );
}
