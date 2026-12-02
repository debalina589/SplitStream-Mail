import React from 'react';
import clsx from 'clsx';

export default function FormField({
  id,
  label,
  error,
  hint,
  required = false,
  children,
  className,
}) {
  const hintId = hint && id ? `${id}-hint` : undefined;
  const errorId = error && id ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={clsx('space-y-1', className)}>
      {label && (
        <label
          htmlFor={id}
          className="block text-sm font-medium text-gray-700 dark:text-gray-300"
        >
          {label} {required && <span className="text-red-500">*</span>}
        </label>
      )}

      {hint && (
        <p id={hintId} className="text-xs text-gray-500 dark:text-gray-400">
          {hint}
        </p>
      )}

      <div>
        {React.isValidElement(children) && id
          ? React.cloneElement(children, {
              id: children.props.id || id,
              'aria-describedby': describedBy,
              'aria-invalid': !!error,
            })
          : children}
      </div>

      {error && (
        <p id={errorId} role="alert" className="text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}

