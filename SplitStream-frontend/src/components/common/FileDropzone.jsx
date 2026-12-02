import { useState, useRef } from 'react';
import clsx from 'clsx';
import { formatBytes } from '../../utils/formatters';

export default function FileDropzone({
  accept = '.eml',
  maxSizeMB = 5,
  onFile,
  validate,
  disabled = false,
  label = 'Drag and drop your file here, or browse',
  hint,
  selectedFile,
  onClear,
  className,
}) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  const processFile = (file) => {
    setError('');
    if (!file) return;

    // Check size limit
    if (maxSizeMB && file.size > maxSizeMB * 1024 * 1024) {
      setError(`File is too large (max ${maxSizeMB} MB).`);
      return;
    }

    // Custom validate function
    if (validate) {
      const customError = validate(file);
      if (customError) {
        setError(customError);
        return;
      }
    }

    onFile?.(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    if (disabled) return;

    const files = e.dataTransfer?.files;
    if (!files || files.length === 0) return;

    if (files.length > 1) {
      setError('Upload one file at a time.');
      return;
    }

    processFile(files[0]);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    if (!disabled) setIsDragOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleInputChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      processFile(file);
    }
  };

  const handleRemove = () => {
    setError('');
    if (inputRef.current) inputRef.current.value = '';
    onClear?.();
  };

  return (
    <div className={clsx('space-y-3', className)}>
      {selectedFile ? (
        <div className="flex items-center justify-between p-4 bg-gray-50 dark:bg-gray-800/70 border border-gray-200 dark:border-gray-700 rounded-xl">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-2xl" aria-hidden="true">
              📄
            </span>
            <div className="min-w-0">
              <div className="text-sm font-semibold text-gray-900 dark:text-gray-100 truncate">
                {selectedFile.name}
              </div>
              <div className="text-xs text-gray-400">
                {formatBytes(selectedFile.size)}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRemove}
            disabled={disabled}
            className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 text-sm font-bold cursor-pointer rounded-lg hover:bg-gray-200 dark:hover:bg-gray-700"
            aria-label="Remove selected file"
          >
            ✕
          </button>
        </div>
      ) : (
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          className={clsx(
            'relative border-2 border-dashed rounded-xl p-8 text-center transition-colors',
            isDragOver
              ? 'border-primary bg-blue-50/50 dark:bg-blue-950/20'
              : 'border-gray-300 dark:border-gray-700 hover:border-gray-400 dark:hover:border-gray-600 bg-white dark:bg-gray-900',
            disabled && 'opacity-50 cursor-not-allowed',
          )}
        >
          <input
            ref={inputRef}
            id="file-dropzone-input"
            type="file"
            accept={accept}
            disabled={disabled}
            onChange={handleInputChange}
            className="sr-only"
          />
          <label
            htmlFor="file-dropzone-input"
            className={clsx(
              'flex flex-col items-center justify-center cursor-pointer focus:outline-none',
              disabled && 'cursor-not-allowed',
            )}
          >
            <span className="text-4xl mb-3 text-gray-400" aria-hidden="true">
              📥
            </span>
            <span className="text-sm font-semibold text-gray-800 dark:text-gray-200">
              {label}
            </span>
            <span className="text-xs text-gray-400 mt-1">
              {hint || `Accepted formats: ${accept} (up to ${maxSizeMB} MB)`}
            </span>
          </label>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="p-3 bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300 text-xs rounded-lg border border-red-200 dark:border-red-800"
        >
          {error}
        </div>
      )}
    </div>
  );
}

