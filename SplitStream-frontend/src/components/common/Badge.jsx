import clsx from 'clsx';

const tones = {
  spam: 'bg-[var(--color-spam-bg)] text-[var(--color-spam)] border border-red-200 dark:border-red-900',
  notspam:
    'bg-[var(--color-notspam-bg)] text-[var(--color-notspam)] border border-green-200 dark:border-green-900',
  warn: 'bg-[var(--color-warn-bg)] text-[var(--color-warn)] border border-amber-200 dark:border-amber-900',
  info: 'bg-[var(--color-info-bg)] text-[var(--color-info)] border border-cyan-200 dark:border-cyan-900',
  neutral: 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700',
};

const defaultIcons = {
  spam: '✖',
  notspam: '✔',
  warn: '⚠',
  info: 'ℹ',
  neutral: '•',
};

export default function Badge({ tone = 'neutral', icon, children, className }) {
  const displayIcon = icon !== undefined ? icon : defaultIcons[tone];

  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold',
        tones[tone] || tones.neutral,
        className,
      )}
    >
      {displayIcon && <span aria-hidden="true">{displayIcon}</span>}
      <span>{children}</span>
    </span>
  );
}

