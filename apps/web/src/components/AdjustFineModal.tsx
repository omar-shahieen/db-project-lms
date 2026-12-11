import { useState, type FormEvent } from 'react';
import { Button, Modal, NumberInput, Stack, Text } from '@mantine/core';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { FineRecord } from '@library-lms/shared';
import { apiFetch } from '../lib/api';
import { notifyError, notifySuccess } from '../lib/notify';
import { usePolicy } from '../lib/policy';

/** Changes the amount of an unpaid fine. Clearing it entirely is "Waive". */
export function AdjustFineModal({ fine, onClose }: { fine: FineRecord; onClose: () => void }) {
  const queryClient = useQueryClient();
  const cap = usePolicy()?.fineCapEgp;
  const [amount, setAmount] = useState<number | string>(fine.amount);
  const value = Number(amount);
  const valid = value > 0 && (cap === undefined || value <= cap);

  const save = useMutation({
    mutationFn: () =>
      apiFetch(`/api/fines/${fine.fineId}/waive`, {
        method: 'PATCH',
        // The endpoint marks a fine paid unless told otherwise
        body: JSON.stringify({ amount: value, paid: false }),
      }),
    onSuccess: () => {
      notifySuccess('Fine updated');
      queryClient.invalidateQueries({ queryKey: ['fines'] });
      onClose();
    },
    onError: notifyError,
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (valid) save.mutate();
  };

  return (
    <Modal opened onClose={onClose} title="Adjust fine">
      <form onSubmit={submit}>
        <Stack gap="sm">
          <Text size="sm">
            <strong>{fine.memberName}</strong> · {fine.bookTitle}
          </Text>
          <NumberInput
            label="Amount (EGP)"
            description={cap === undefined ? undefined : `More than 0, at most ${cap}`}
            min={0}
            max={cap}
            decimalScale={2}
            value={amount}
            onChange={setAmount}
          />
          <Button type="submit" loading={save.isPending} disabled={!valid || value === fine.amount}>
            Save
          </Button>
        </Stack>
      </form>
    </Modal>
  );
}
