import clsx from 'clsx';

export default function JobStatusPill({ status, attempts = 1, maxAttempts = 3, className }) {
  const configs = {
    queued: {
      label: 'Queued',
      helper: 'Waiting for a worker',
      classes: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300 border-gray-200 dark:border-gray-700',
      icon: '⏳',
    },
    processing: {
      label: 'Checking',
      helper: 'A worker is checking this email',
      classes: 'bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300 border-blue-200 dark:border-blue-800',
      spin: true,
    },
    retrying: {
      label: `Retrying (${attempts} of ${maxAttempts})`,
      helper: 'Interrupted — trying again',
      classes: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300 border-amber-200 dark:border-amber-800',
      icon: '⚠',
    },
    completed: {
      label: 'Done',
      helper: 'Analysis complete',
      classes: 'bg-green-50 text-green-700 dark:bg-green-950/40 dark:text-green-300 border-green-200 dark:border-green-800',
      icon: '✔',
    },
    failed: {
      label: 'Failed',
      helper: `Could not be checked after ${maxAttempts} attempts`,
      classes: 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300 border-red-200 dark:border-red-800',
      icon: '✖',
    },
  };

  const current = configs[status] || configs.queued;

  return (
    <div className={clsx('inline-flex items-center gap-1.5', className)}>
      <span
        className={clsx(
          'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border',
          current.classes,
        )}
      >
        {current.spin ? (
          <span
            className="h-3 w-3 animate-spin rounded-full border-2 border-current border-t-transparent"
            aria-hidden="true"
          />
        ) : (
          <span aria-hidden="true">{current.icon}</span>
        )}
        <span>{current.label}</span>
      </span>
    </div>
  );
}

