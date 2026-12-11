import { useState } from 'react';
import { Box, Text } from '@mantine/core';

export interface BookRichMeta {
  coverUrl: string;
  synopsis: string;
  pages: number;
  rating: number;
  language: string;
  edition: string;
  accentColor: string;
}

const CURATED_BOOKS_BY_ISBN: Record<string, BookRichMeta> = {
  '9781449373320': {
    coverUrl: '/covers/9781449373320.jpg',
    synopsis:
      'A comprehensive guide to the principles behind reliable, scalable, and maintainable data systems—covering replication, partitioning, consensus, batch processing, and stream architectures.',
    pages: 616,
    rating: 4.9,
    language: 'English',
    edition: '1st Edition',
    accentColor: '#0f4c81',
  },
  '9780132350884': {
    coverUrl: '/covers/9780132350884.jpg',
    synopsis:
      'Practical principles, patterns, and case studies for writing readable, maintainable, and defect-free software through disciplined agile craftsmanship and continuous refactoring.',
    pages: 464,
    rating: 4.7,
    language: 'English',
    edition: '1st Edition',
    accentColor: '#1e3a8a',
  },
  '9780201633610': {
    coverUrl: '/covers/9780201633610.jpg',
    synopsis:
      'The seminal Gang of Four catalog of 23 creational, structural, and behavioral object-oriented design patterns that form the foundation of modern software architecture.',
    pages: 395,
    rating: 4.8,
    language: 'English',
    edition: 'Hardcover Classic',
    accentColor: '#7c2d12',
  },
  '9780262510875': {
    coverUrl: '/covers/9780262510875.jpg',
    synopsis:
      'MIT’s legendary "Wizard Book" exploring abstraction, recursion, state, metalinguistic interpreters, and register machines to reveal the deep structure of computation.',
    pages: 657,
    rating: 4.9,
    language: 'English',
    edition: '2nd Edition',
    accentColor: '#4c1d95',
  },
  '9789774164941': {
    coverUrl: '/covers/9789774164941.jpg',
    synopsis:
      'Volume One of Nobel laureate Naguib Mahfouz’s masterwork Cairo Trilogy, chronicling the Abd al-Jawad family in historic Islamic Cairo amid the social currents of 1917–1919.',
    pages: 512,
    rating: 4.8,
    language: 'English / Arabic Trans.',
    edition: 'AUC Press Edition',
    accentColor: '#92400e',
  },
  '9789774165009': {
    coverUrl: '/covers/9789774165009.jpg',
    synopsis:
      'An allegorical masterpiece tracing generations of a Cairo alleyway as they struggle against tyranny, injustice, and the search for transcendent meaning and scientific truth.',
    pages: 448,
    rating: 4.7,
    language: 'English / Arabic Trans.',
    edition: 'Centennial Edition',
    accentColor: '#78350f',
  },
  '9780691166285': {
    coverUrl: '/covers/9780691166285.jpg',
    synopsis:
      'Ibn Khaldun’s fourteenth-century magnum opus laying the foundations of historiography, sociology, economics, and the rise and decline of civilizations through social cohesion (Asabiyyah).',
    pages: 512,
    rating: 4.9,
    language: 'English',
    edition: 'Princeton Classics',
    accentColor: '#065f46',
  },
  '9780262046305': {
    coverUrl: '/covers/9780262046305.jpg',
    synopsis:
      'The authoritative reference on algorithm design and mathematical complexity analysis, covering graph algorithms, dynamic programming, amortized analysis, and NP-completeness.',
    pages: 1312,
    rating: 4.9,
    language: 'English',
    edition: '4th Edition',
    accentColor: '#991b1b',
  },
  '9780134685991': {
    coverUrl: '/covers/9780134685991.jpg',
    synopsis:
      'Ninety indispensable rules and best practices for mastering the Java platform, covering generics, concurrency, lambdas, streams, and robust API design.',
    pages: 416,
    rating: 4.8,
    language: 'English',
    edition: '3rd Edition',
    accentColor: '#1d4ed8',
  },
  '9780140449136': {
    coverUrl: '/covers/9780140449136.jpg',
    synopsis:
      'Homer’s immortal epic of Odysseus’s ten-year voyage home to Ithaca after the fall of Troy, in Robert Fagles’s acclaimed Penguin Classics translation.',
    pages: 560,
    rating: 4.8,
    language: 'English',
    edition: 'Penguin Classics',
    accentColor: '#1e293b',
  },
  '9780140449266': {
    coverUrl: '/covers/9780140449266.jpg',
    synopsis:
      'The private Stoic reflections of Roman Emperor Marcus Aurelius on duty, resilience, mortality, and rational harmony with nature.',
    pages: 304,
    rating: 4.9,
    language: 'English',
    edition: 'Penguin Classics',
    accentColor: '#3f3f46',
  },
  '9780691125886': {
    coverUrl: '/covers/9780691125886.jpg',
    synopsis:
      'George Pólya’s timeless treatise on heuristic problem-solving methods, mathematical discovery, and structured reasoning across science and engineering.',
    pages: 288,
    rating: 4.8,
    language: 'English',
    edition: 'Expanded Princeton Edition',
    accentColor: '#0f766e',
  },
};

export function normalizeIsbn(isbn?: string | null): string {
  if (!isbn) return '';
  return isbn.replace(/[^0-9Xx]/g, '');
}

export function getBookRichMeta(isbn?: string | null, title?: string): BookRichMeta {
  const clean = normalizeIsbn(isbn);
  if (clean && CURATED_BOOKS_BY_ISBN[clean]) {
    return CURATED_BOOKS_BY_ISBN[clean];
  }

  // Fallback cover from OpenLibrary for newly added ISBNs
  const coverUrl = clean
    ? `https://covers.openlibrary.org/b/isbn/${clean}-L.jpg?default=false`
    : '';

  return {
    coverUrl,
    synopsis:
      title
        ? `Authoritative library edition of "${title}", cataloged in the Alexandria Municipal Library collection for academic research and member circulation.`
        : 'Cataloged volume in the Alexandria Municipal Library collection.',
    pages: 340,
    rating: 4.6,
    language: 'English',
    edition: 'Library Edition',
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
  const meta = getBookRichMeta(isbn, title);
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
