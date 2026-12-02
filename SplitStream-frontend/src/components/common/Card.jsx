import clsx from 'clsx';

export default function Card({ title, subtitle, children, className, actions, ...rest }) {
  return (
    <div
      className={clsx(
        'bg-white dark:bg-gray-900 rounded-[var(--radius)] shadow-[var(--shadow)] border border-gray-200 dark:border-gray-800 p-4 sm:p-5 transition-colors',
        className,
      )}
      {...rest}
    >
      {(title || subtitle || actions) && (
        <div className="mb-3 flex items-start justify-between gap-3 border-b border-gray-100 dark:border-gray-800/80 pb-2.5">
          <div>
            {title && (
              <h2 className="text-sm sm:text-base font-semibold text-gray-900 dark:text-gray-100">{title}</h2>
            )}
            {subtitle && (
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{subtitle}</p>
            )}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </div>
  );
}
