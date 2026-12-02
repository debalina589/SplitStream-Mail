import clsx from 'clsx';
import Badge from '../common/Badge';

export default function PredictionBadge({ label, confidence, className }) {
  const isSpam = label === 'spam';

  return (
    <div className={clsx('inline-flex items-center gap-2', className)}>
      <Badge
        tone={isSpam ? 'spam' : 'notspam'}
        className="px-3 py-1 text-sm font-bold uppercase tracking-wider"
      >
        {isSpam ? 'Spam' : 'Not Spam'}
      </Badge>
      {confidence !== undefined && (
        <span className="text-xs text-gray-500 font-medium">
          ({Math.round(confidence * 100)}% confidence)
        </span>
      )}
    </div>
  );
}

