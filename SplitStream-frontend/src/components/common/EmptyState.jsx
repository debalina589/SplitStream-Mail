import clsx from 'clsx';

export default function EmptyState({ title, message, icon = '📭', action, className }) {
  return (
    <div
      className={clsx(
        'flex flex-col items-center justify-center py-12 px-4 text-center',
        className,
      )}
    >
      {icon && (
        <div className="text-4xl mb-3 text-gray-400" aria-hidden="true">
          {icon}
        </div>
      )}
      <h3 className="text-base font-semibold text-gray-900 dark:text-gray-100">{title}</h3>
      {message && (
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400 max-w-sm">{message}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

