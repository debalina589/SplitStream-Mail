import clsx from 'clsx';
import { formatPercentage } from '../../utils/formatters';

export default function ConfidenceBar({ probability = 0.5, label = 'spam', className }) {
  const isSpam = label === 'spam';
  const pct = Math.round(probability * 100);

  return (
    <div className={clsx('space-y-1.5', className)}>
      <div className="flex justify-between items-center text-xs">
        <span className="font-medium text-gray-700 dark:text-gray-300">
          Model confidence: <span className="font-bold">{formatPercentage(probability)}</span>
        </span>
        <span className="text-[11px] text-gray-400">
          Predicted: <span className="font-semibold capitalize">{label === 'not_spam' ? 'Not Spam' : 'Spam'}</span>
        </span>
      </div>

      <div className="w-full bg-gray-200 dark:bg-gray-700 h-2.5 rounded-full overflow-hidden">
        <div
          className={clsx(
            'h-full rounded-full transition-all duration-500',
            isSpam ? 'bg-[var(--color-spam)]' : 'bg-[var(--color-notspam)]',
          )}
          style={{ width: `${Math.max(5, Math.min(100, pct))}%` }}
        />
      </div>

      <p className="text-[11px] text-gray-400">
        Confidence represents statistical model probability, not absolute certainty.
      </p>
    </div>
  );
}

