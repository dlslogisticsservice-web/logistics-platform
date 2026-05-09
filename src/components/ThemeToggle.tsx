'use client';

import { useTheme } from 'next-themes';
import { Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';

interface ThemeToggleProps {
  /** "icon" shows only the icon, "full" shows icon + label */
  variant?: 'icon' | 'full';
  className?: string;
}

export function ThemeToggle({ variant = 'full', className }: ThemeToggleProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  if (!mounted) {
    return (
      <div
        className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors ${className ?? ''}`}
        style={{ background: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
        aria-hidden
      />
    );
  }

  const isDark = resolvedTheme === 'dark';

  return (
    <button
      type="button"
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold transition-colors ${className ?? ''}`}
      style={{ background: 'var(--card)', borderColor: 'var(--border)', color: 'var(--text)' }}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      {isDark ? <Sun size={16} /> : <Moon size={16} />}
      {variant === 'full' && (isDark ? 'Light Mode' : 'Dark Mode')}
    </button>
  );
}
