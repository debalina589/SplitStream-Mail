import React from 'react';
import { useTheme } from '../../store/ThemeContext';
import clsx from 'clsx';

export default function ThemeToggle({ variant = 'dropdown', className }) {
  const { theme, setTheme, toggleTheme, isDark } = useTheme();

  // Simple icon button toggle (switches between Light and Dark)
  if (variant === 'button') {
    return (
      <button
        type="button"
        onClick={toggleTheme}
        aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
        title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
        className={clsx(
          'p-1.5 rounded-lg text-muted hover:text-text hover:bg-surface-2 transition-colors flex items-center justify-center cursor-pointer',
          className,
        )}
      >
        {isDark ? (
          <span className="text-base" role="img" aria-hidden="true">☀️</span>
        ) : (
          <span className="text-base" role="img" aria-hidden="true">🌙</span>
        )}
      </button>
    );
  }

  // Segmented control: System / Light / Dark
  return (
    <div
      role="group"
      aria-label="Theme selection"
      className={clsx(
        'inline-flex items-center p-1 rounded-lg bg-surface-2 border border-border text-xs font-medium',
        className,
      )}
    >
      {[
        { id: 'light', label: 'Light', icon: '☀️' },
        { id: 'dark', label: 'Dark', icon: '🌙' },
        { id: 'system', label: 'System', icon: '💻' },
      ].map((opt) => {
        const isSelected = theme === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => setTheme(opt.id)}
            aria-pressed={isSelected}
            className={clsx(
              'flex items-center gap-1.5 px-2.5 py-1 rounded-md transition-all cursor-pointer',
              isSelected
                ? 'bg-surface text-primary shadow-xs font-semibold'
                : 'text-muted hover:text-text',
            )}
          >
            <span aria-hidden="true">{opt.icon}</span>
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
