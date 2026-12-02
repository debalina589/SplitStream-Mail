export default function AttemptsIndicator({ attempts = 1, max = 3, className }) {
  return (
    <span className={`text-xs text-amber-600 dark:text-amber-400 font-medium ${className || ''}`}>
      Attempt {attempts} of {max}
    </span>
  );
}

