import { useState } from 'react';
import { Box, Text } from '@mantine/core';

const COLORS = ['#0f4c81', '#1e3a8a', '#7c2d12', '#4c1d95', '#92400e', '#065f46', '#991b1b', '#0f766e'];

const SIZES = {
  md: { width: 88, height: 128, fontSize: 10 },
  xl: { width: 200, height: 294, fontSize: 15 },
};

/** Local cover file first, then Open Library; the title card shows if both fail. */
function coverSources(isbn: string): string[] {
  if (!isbn) return [];
  return [
    `/covers/${isbn}.jpg`,
    `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg?default=false`,
  ];
}

/** Stable fallback colour per book. */
function colorFor(key: string): string {
  let hash = 0;
  for (const ch of key) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return COLORS[hash % COLORS.length];
}

export function BookCover({
  isbn,
  title,
  size = 'md',
}: {
  isbn: string;
  title: string;
  size?: keyof typeof SIZES;
}) {
  const cleanIsbn = isbn.replace(/[^0-9Xx]/g, '');
  const [failed, setFailed] = useState({ isbn: cleanIsbn, count: 0 });
  const failures = failed.isbn === cleanIsbn ? failed.count : 0;
  const url = coverSources(cleanIsbn)[failures];
  const { width, height, fontSize } = SIZES[size];

  return (
    <Box
      w={width}
      h={height}
      bg={colorFor(cleanIsbn || title)}
      c="white"
      style={{ borderRadius: 8, overflow: 'hidden', flexShrink: 0 }}
    >
      {url ? (
        <img
          src={url}
          alt={`Cover of ${title}`}
          loading="lazy"
          width="100%"
          height="100%"
          onError={() => setFailed({ isbn: cleanIsbn, count: failures + 1 })}
          style={{ objectFit: 'cover', display: 'block' }}
        />
      ) : (
        <Text p={8} fw={700} lineClamp={5} style={{ fontSize }}>
          {title}
        </Text>
      )}
    </Box>
  );
}
