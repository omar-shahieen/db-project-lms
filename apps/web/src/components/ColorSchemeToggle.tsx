import {
  ActionIcon,
  Tooltip,
  useComputedColorScheme,
  useMantineColorScheme,
} from '@mantine/core';
import { Moon, Sun } from 'lucide-react';

export function ColorSchemeToggle({ size = 'lg' }: { size?: 'md' | 'lg' }) {
  const { setColorScheme } = useMantineColorScheme();
  const computed = useComputedColorScheme('light', {
    getInitialValueInEffect: false,
  });
  const isDark = computed === 'dark';
  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <Tooltip label={label} withArrow>
      <ActionIcon
        variant="default"
        size={size}
        radius="md"
        aria-label={label}
        onClick={() => setColorScheme(isDark ? 'light' : 'dark')}
        className="lms-scheme-toggle"
      >
        {isDark ? <Sun size={17} /> : <Moon size={17} />}
      </ActionIcon>
    </Tooltip>
  );
}
