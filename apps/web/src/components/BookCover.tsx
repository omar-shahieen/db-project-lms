import { useState } from 'react';
import { Box, Text } from '@mantine/core';

interface CoverStyle {
  coverUrl: string;
  accentColor: string;
}

const CURATED_BOOKS_BY_ISBN: Record<string, CoverStyle> = {
  '9781449373320': {
    coverUrl: '/covers/9781449373320.jpg',
    accentColor: '#0f4c81',
  },
  '9780132350884': {
    coverUrl: '/covers/9780132350884.jpg',
    accentColor: '#1e3a8a',
  },
  '9780201633610': {
    coverUrl: '/covers/9780201633610.jpg',
    accentColor: '#7c2d12',
  },
  '9780262510875': {
    coverUrl: '/covers/9780262510875.jpg',
    accentColor: '#4c1d95',
  },
  '9789774164941': {
    coverUrl: '/covers/9789774164941.jpg',
    accentColor: '#92400e',
  },
  '9789774165009': {
    coverUrl: '/covers/9789774165009.jpg',
    accentColor: '#78350f',
  },
  '9780691166285': {
    coverUrl: '/covers/9780691166285.jpg',
    accentColor: '#065f46',
  },
  '9780262046305': {
    coverUrl: '/covers/9780262046305.jpg',
    accentColor: '#991b1b',
  },
  '9780134685991': {
    coverUrl: '/covers/9780134685991.jpg',
    accentColor: '#1d4ed8',
  },
  '9780140449136': {
    coverUrl: '/covers/9780140449136.jpg',
    accentColor: '#1e293b',
  },
  '9780140449266': {
    coverUrl: '/covers/9780140449266.jpg',
    accentColor: '#3f3f46',
  },
  '9780691125886': {
    coverUrl: '/covers/9780691125886.jpg',
    accentColor: '#0f766e',
  },
};

function normalizeIsbn(isbn?: string | null): string {
  if (!isbn) return '';
  return isbn.replace(/[^0-9Xx]/g, '');
}

function coverStyle(isbn?: string | null): CoverStyle {
  const clean = normalizeIsbn(isbn);
  if (clean && CURATED_BOOKS_BY_ISBN[clean]) return CURATED_BOOKS_BY_ISBN[clean];

  // Fallback cover from OpenLibrary for newly added ISBNs
  return {
    coverUrl: clean ? `https://covers.openlibrary.org/b/isbn/${clean}-L.jpg?default=false` : '',
    accentColor: '#1e3a8a',
  };
}

interface BookCoverProps {
  isbn?: string | null;
  title: string;
  authors?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
}

const SIZE_MAP = {
  xs: { width: 38, height: 56, radius: 4, fontSize: 7 },
  sm: { width: 52, height: 76, radius: 6, fontSize: 8 },
  md: { width: 88, height: 128, radius: 8, fontSize: 10 },
  lg: { width: 140, height: 206, radius: 10, fontSize: 12 },
  xl: { width: 200, height: 294, radius: 12, fontSize: 15 },
};

export function BookCover({
  isbn,
  title,
  authors,
  size = 'md',
}: BookCoverProps) {
  const [imgError, setImgError] = useState(false);
  const meta = coverStyle(isbn);
  const dims = SIZE_MAP[size];
  const showImage = Boolean(meta.coverUrl) && !imgError;

  return (
    <Box
      className="lms-book-cover"
      style={{
        width: dims.width,
        height: dims.height,
        minWidth: dims.width,
        borderRadius: dims.radius,
        position: 'relative',
        overflow: 'hidden',
        boxShadow:
          size === 'xl' || size === 'lg'
            ? '0 20px 30px -10px rgba(15, 23, 42, 0.32), 0 4px 10px rgba(15, 23, 42, 0.14)'
            : '0 6px 14px -3px rgba(15, 23, 42, 0.22), 0 2px 5px rgba(15, 23, 42, 0.1)',
        background: `linear-gradient(145deg, ${meta.accentColor} 0%, #0f172a 100%)`,
        border: '1px solid rgba(255, 255, 255, 0.14)',
        userSelect: 'none',
        flexShrink: 0,
      }}
    >
      {showImage ? (
        <img
          src={meta.coverUrl}
          alt={`Cover of ${title}`}
          loading="lazy"
          onError={() => setImgError(true)}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
          }}
        />
      ) : (
        <Box
          p={size === 'xs' || size === 'sm' ? 4 : 10}
          style={{
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            color: '#f8fafc',
          }}
        >
          <Text
            fw={700}
            lineClamp={3}
            style={{
              fontSize: dims.fontSize,
              lineHeight: 1.25,
              fontFamily: '"Newsreader", Georgia, serif',
            }}
          >
            {title}
          </Text>
          {authors && size !== 'xs' && (
            <Text
              lineClamp={1}
              style={{
                fontSize: Math.max(dims.fontSize - 2, 7),
                opacity: 0.8,
              }}
            >
              {authors}
            </Text>
          )}
        </Box>
      )}

      {/* Realistic book spine highlight & crease overlay */}
      <Box
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          background:
            'linear-gradient(90deg, rgba(255,255,255,0.22) 0%, rgba(0,0,0,0.18) 4%, rgba(255,255,255,0.08) 7%, rgba(255,255,255,0) 16%, rgba(0,0,0,0.08) 100%)',
        }}
      />
    </Box>
  );
}
