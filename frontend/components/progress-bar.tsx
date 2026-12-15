import type { Progress } from '@frontend/lib/types';

/**
 * The progress bar every learner-facing view shares. It renders the percentage
 * the API computed - the component never does its own arithmetic.
 */
export function ProgressBar({
  progress,
  showLabel = true,
  size = 'md',
}: {
  progress: Progress;
  showLabel?: boolean;
  size?: 'sm' | 'md';
}) {
  const height = size === 'sm' ? 'h-1.5' : 'h-2.5';

  return (
    <div>
      {showLabel ? (
        <div className="mb-1.5 flex items-baseline justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>
            {progress.completed} of {progress.total} lessons complete
          </span>
          <span className="font-semibold text-brand-600 dark:text-brand-400">{progress.percentage}%</span>
        </div>
      ) : null}

      <div
        className={`w-full overflow-hidden rounded-full ${height} bg-brand-500/15 dark:bg-brand-500/20`}
        role="progressbar"
        aria-valuenow={progress.percentage}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Course progress"
      >
        <div
          className={`${height} rounded-full transition-[width] duration-500 bg-gradient-to-r from-brand-400 to-brand-600 shadow-brand`}
          style={{ width: `${progress.percentage}%` }}
        />
      </div>
    </div>
  );
}
