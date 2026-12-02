import clsx from 'clsx';

export default function Spinner({ label = 'Loading…', size = 'md', className }) {
  const sizes = {
    sm: 'h-4 w-4 border-2',
    md: 'h-6 w-6 border-2',
    lg: 'h-8 w-8 border-3',
  };

  return (
    <div role="status" className={clsx('inline-flex items-center gap-2', className)}>
      <span
        className={clsx(
          'animate-spin rounded-full border-current border-t-transparent text-primary',
          sizes[size] || sizes.md,
        )}
        aria-hidden="true"
      />
      <span className="sr-only">{label}</span>
    </div>
  );
}

