import clsx from 'clsx';

const disclaimers = {
  D1: {
    text: 'Not Spam is a prediction, not proof of safety.',
    tone: 'warn',
  },
  D2: {
    text: 'Highlighted words show what influenced the model. They are not the true reason an email is malicious.',
    tone: 'info',
  },
  D3: {
    text: 'Link checks are indicators only. Links were not opened.',
    tone: 'info',
  },
  D4: {
    text: 'Prediction quality may differ by language (English, Bengali, Hindi).',
    tone: 'info',
  },
};

export default function DisclaimerBanner({ variant = 'D1', customText, className }) {
  const item = disclaimers[variant] || disclaimers.D1;
  const message = customText || item.text;

  return (
    <div
      role="note"
      className={clsx(
        'flex items-center gap-2 p-3 rounded-lg text-xs font-medium border',
        item.tone === 'warn'
          ? 'bg-[var(--color-warn-bg)] text-[var(--color-warn)] border-amber-200 dark:border-amber-900'
          : 'bg-[var(--color-info-bg)] text-[var(--color-info)] border-cyan-200 dark:border-cyan-900',
        className,
      )}
    >
      <span aria-hidden="true">{item.tone === 'warn' ? '⚠' : 'ℹ'}</span>
      <span>{message}</span>
    </div>
  );
}

