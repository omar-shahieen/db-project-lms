import { useQuery } from '@tanstack/react-query';
import type { LibraryInfo } from '@library-lms/shared';
import { apiFetch } from './api';

/** The library's name as stored in the database. Empty while loading. */
export function useLibraryName(): string {
  const { data } = useQuery({
    queryKey: ['library'],
    queryFn: () => apiFetch<LibraryInfo>('/api/library'),
    staleTime: Infinity,
  });
  return data?.name ?? '';
}
