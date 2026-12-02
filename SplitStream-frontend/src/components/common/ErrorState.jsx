import clsx from 'clsx';
import Button from './Button';

export default function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  className,
}) {
  return (
    <div
      role="alert"
      className={clsx(
        'flex flex-col items-center justify-center py-10 px-4 text-center rounded-lg border border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-900',
        className,
      )}
    >
      <div className="text-3xl mb-2 text-red-500" aria-hidden="true">
        ⚠
      </div>
      <h3 className="text-base font-semibold text-red-900 dark:text-red-200">{title}</h3>
      {message && (
        <p className="mt-1 text-sm text-red-700 dark:text-red-300 max-w-md">{message}</p>
      )}
      {onRetry && (
        <div className="mt-4">
          <Button variant="secondary" onClick={onRetry}>
            Try again
          </Button>
        </div>
      )}
    </div>
  );
}

