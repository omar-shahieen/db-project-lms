import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from './api';
import { notifyError, notifySuccess } from './notify';

export function useReserve() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (bookId: number) =>
      apiFetch('/api/reservations', { method: 'POST', body: JSON.stringify({ bookId }) }),
    onSuccess: () => {
      notifySuccess('Reservation placed');
      queryClient.invalidateQueries({ queryKey: ['reservations'] });
    },
    onError: notifyError,
    // Reload availability either way: a refusal usually means the page is out of date
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['books'] }),
  });
}
