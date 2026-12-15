'use client';

import { useState, useTransition } from 'react';

import { toggleLessonCompleteAction } from '@frontend/actions/progress';
import type { Progress } from '@frontend/lib/types';
import { Alert, Button } from './ui';
import { ProgressBar } from './progress-bar';

/**
 * The "mark complete" control.
 *
 * The button flips optimistically, but the numbers shown come from the response
 * the API sends back, so the percentage on screen is always the stored one.
 * A failed request rolls the checkbox back and says why.
 */
export function LessonCompleteToggle({
  lessonId,
  initialCompleted,
  initialProgress,
}: {
  lessonId: string;
  initialCompleted: boolean;
  initialProgress: Progress;
}) {
  const [completed, setCompleted] = useState(initialCompleted);
  const [progress, setProgress] = useState(initialProgress);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const toggle = () => {
    const next = !completed;
    setError(null);

    startTransition(async () => {
      const result = await toggleLessonCompleteAction(lessonId, next);

      if (!result.ok) {
        setError(result.message);
        return;
      }

      setCompleted(result.completed);
      setProgress(result.progress);
    });
  };

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
      <ProgressBar progress={progress} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {completed ? 'You have completed this lesson.' : 'Finished reading? Mark it complete.'}
        </p>

        <Button
          type="button"
          onClick={toggle}
          disabled={pending}
          variant={completed ? 'secondary' : 'primary'}
        >
          {pending ? 'Saving…' : completed ? 'Mark as not complete' : 'Mark lesson complete'}
        </Button>
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}
    </div>
  );
}
