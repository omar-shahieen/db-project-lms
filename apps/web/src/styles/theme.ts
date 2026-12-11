import { createTheme } from '@mantine/core';

export const libraryTheme = createTheme({
  primaryColor: 'buckram',
  // Lighter primary shade in dark mode keeps buttons/links readable on dark surfaces.
  primaryShade: { light: 6, dark: 5 },
  autoContrast: true,
  colors: {
    // Green-tinted slate used by Mantine for all dark-mode surfaces and text.
    dark: [
      '#d5dfda',
      '#b3c2bb',
      '#8fa29a',
      '#647870',
      '#3a4d46',
      '#24322d',
      '#1a2622',
      '#121b18',
      '#0e1513',
      '#0b1210',
    ],
    buckram: [
      '#eef7f2',
      '#d8ebe0',
      '#b2d6c3',
      '#86bfa2',
      '#5ea883',
      '#3f9169',
      '#1e6b4b',
      '#17553c',
      '#11402d',
      '#0b2b1e',
    ],
    crimson: [
      '#fef2f2',
      '#fee2e2',
      '#fecaca',
      '#fca5a5',
      '#f87171',
      '#ef4444',
      '#dc2626',
      '#b91c1c',
      '#991b1b',
      '#7f1d1d',
    ],
    brass: [
      '#fffbeb',
      '#fef3c7',
      '#fde68a',
      '#fcd34d',
      '#fbbf24',
      '#f59e0b',
      '#d97706',
      '#b45309',
      '#92400e',
      '#78350f',
    ],
    royal: [
      '#eff6ff',
      '#dbeafe',
      '#bfdbfe',
      '#93c5fd',
      '#60a5fa',
      '#3b82f6',
      '#2563eb',
      '#1d4ed8',
      '#1e40af',
      '#1e3a8a',
    ],
  },
  fontFamily:
    '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  fontFamilyMonospace:
    '"JetBrains Mono", ui-monospace, SFMono-Regular, monospace',
  headings: {
    fontFamily:
      '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif',
    fontWeight: '700',
  },
  defaultRadius: 'md',
  components: {
    Button: {
      defaultProps: {
        radius: 'md',
      },
      styles: {
        root: {
          fontWeight: 600,
          transition: 'transform 140ms ease, box-shadow 140ms ease',
        },
      },
    },
    Paper: {
      defaultProps: {
        radius: 'lg',
      },
    },
    Badge: {
      defaultProps: {
        radius: 'sm',
      },
      styles: {
        root: {
          fontWeight: 600,
          letterSpacing: '0.02em',
        },
      },
    },
    Modal: {
      defaultProps: {
        radius: 'lg',
        centered: true,
        overlayProps: {
          backgroundOpacity: 0.45,
          blur: 4,
        },
      },
    },
    TextInput: {
      defaultProps: {
        radius: 'md',
      },
    },
    PasswordInput: {
      defaultProps: {
        radius: 'md',
      },
    },
    Select: {
      defaultProps: {
        radius: 'md',
      },
    },
    MultiSelect: {
      defaultProps: {
        radius: 'md',
      },
    },
    NumberInput: {
      defaultProps: {
        radius: 'md',
      },
    },
  },
});
