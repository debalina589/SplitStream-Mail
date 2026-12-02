import clsx from 'clsx';

export default function Button({
  variant = 'primary',
  loading = false,
  disabled,
  children,
  className,
  type = 'button',
  ...rest
}) {
  const styles = {
    primary:
      'bg-primary text-white hover:bg-[var(--color-primary-hover)] focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
    secondary:
      'bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 text-[var(--color-text)] hover:bg-gray-50 dark:hover:bg-gray-700 focus-visible:ring-2 focus-visible:ring-gray-400',
    danger:
      'bg-[var(--color-spam)] text-white hover:opacity-90 focus-visible:ring-2 focus-visible:ring-red-400',
  };

  return (
    <button
      type={type}
      className={clsx(
        'inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer',
        styles[variant] || styles.primary,
        className,
      )}
      disabled={disabled || loading}
      aria-busy={loading}
      {...rest}
    >
      {loading && (
        <span
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          aria-hidden="true"
        />
      )}
      {children}
    </button>
  );
}

