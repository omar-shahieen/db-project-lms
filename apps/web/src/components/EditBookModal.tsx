import { useState, type FormEvent } from 'react';
import { Button, Modal, MultiSelect, NumberInput, Select, Stack, TextInput } from '@mantine/core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LIMITS, type BookDetail, type UpdateBookDto } from '@library-lms/shared';
import { apiFetch } from '../lib/api';
import { notifyError, notifySuccess } from '../lib/notify';

/** Mounted only while open, so the form starts from the current book each time. */
export function EditBookModal({ book, onClose }: { book: BookDetail; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [title, setTitle] = useState(book.title);
  const [year, setYear] = useState<number | string>(book.publicationYear ?? '');
  const [categoryId, setCategoryId] = useState(String(book.categoryId));
  const [publisherId, setPublisherId] = useState(String(book.publisherId));
  const [authorIds, setAuthorIds] = useState(book.authorIds.map(String));

  const meta = useQuery({
    queryKey: ['books', 'meta'],
    queryFn: () =>
      apiFetch<{
        categories: { categoryId: number; name: string }[];
        publishers: { publisherId: number; name: string }[];
        authors: { authorId: number; name: string }[];
      }>('/api/books/meta'),
  });

  const save = useMutation({
    mutationFn: (dto: UpdateBookDto) =>
      apiFetch(`/api/books/${book.bookId}`, { method: 'PATCH', body: JSON.stringify(dto) }),
    onSuccess: () => {
      notifySuccess('Book updated');
      queryClient.invalidateQueries({ queryKey: ['books'] });
      onClose();
    },
    onError: notifyError,
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate({
      title,
      publicationYear: Number(year) || null,
      categoryId: Number(categoryId),
      publisherId: Number(publisherId),
      authorIds: authorIds.map(Number),
    });
  };

  return (
    <Modal opened onClose={onClose} title="Edit book">
      <form onSubmit={submit}>
        <Stack gap="sm">
          <TextInput label="Title" required value={title} onChange={(e) => setTitle(e.currentTarget.value)} />
          <NumberInput label="Publication year" min={LIMITS.publicationYearMin} max={LIMITS.publicationYearMax} value={year} onChange={setYear} />
          <Select
            label="Category"
            required
            allowDeselect={false}
            data={(meta.data?.categories ?? []).map((c) => ({ value: String(c.categoryId), label: c.name }))}
            value={categoryId}
            onChange={(value) => value && setCategoryId(value)}
          />
          <Select
            label="Publisher"
            required
            allowDeselect={false}
            data={(meta.data?.publishers ?? []).map((p) => ({ value: String(p.publisherId), label: p.name }))}
            value={publisherId}
            onChange={(value) => value && setPublisherId(value)}
          />
          <MultiSelect
            label="Authors"
            data={(meta.data?.authors ?? []).map((a) => ({ value: String(a.authorId), label: a.name }))}
            value={authorIds}
            onChange={setAuthorIds}
          />
          <Button type="submit" loading={save.isPending} disabled={authorIds.length === 0}>
            Save
          </Button>
        </Stack>
      </form>
    </Modal>
  );
}
