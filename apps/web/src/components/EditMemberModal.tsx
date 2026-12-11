import { useState, type FormEvent } from 'react';
import { Button, Modal, Stack, TextInput } from '@mantine/core';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { MemberRecord, UpdateMemberDto } from '@library-lms/shared';
import { apiFetch } from '../lib/api';
import { notifyError, notifySuccess } from '../lib/notify';

export function EditMemberModal({ member, onClose }: { member: MemberRecord; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(member.name);
  const [phone, setPhone] = useState(member.phone ?? '');
  const [membershipExpiry, setExpiry] = useState(member.membershipExpiry);

  const save = useMutation({
    mutationFn: (dto: UpdateMemberDto) =>
      apiFetch(`/api/members/${member.memberId}`, { method: 'PATCH', body: JSON.stringify(dto) }),
    onSuccess: () => {
      notifySuccess('Member updated');
      queryClient.invalidateQueries({ queryKey: ['members'] });
      onClose();
    },
    onError: notifyError,
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    // An empty string clears the phone; the API treats null as "unchanged"
    save.mutate({ name, phone, membershipExpiry });
  };

  return (
    <Modal opened onClose={onClose} title="Edit member">
      <form onSubmit={submit}>
        <Stack gap="sm">
          <TextInput label="Full name" required value={name} onChange={(e) => setName(e.currentTarget.value)} />
          <TextInput label="Phone" value={phone} onChange={(e) => setPhone(e.currentTarget.value)} />
          <TextInput
            label="Membership expiry"
            type="date"
            required
            value={membershipExpiry}
            onChange={(e) => setExpiry(e.currentTarget.value)}
          />
          <Button type="submit" loading={save.isPending}>
            Save
          </Button>
        </Stack>
      </form>
    </Modal>
  );
}
