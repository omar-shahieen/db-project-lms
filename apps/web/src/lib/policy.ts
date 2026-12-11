import { useQuery } from '@tanstack/react-query';
import type { LibraryPolicy } from '@library-lms/shared';
import { apiFetch } from './api';

/** Loan, fine and hold limits as defined in the database. Undefined while loading. */
export function usePolicy(): LibraryPolicy | undefined {
  return useQuery({
    queryKey: ['policy'],
    queryFn: () => apiFetch<LibraryPolicy>('/api/policy'),
    staleTime: 5 * 60_000,
  }).data;
}
