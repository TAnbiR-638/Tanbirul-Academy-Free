import type { GradedAnswer, QuizResult } from '@frontend/lib/types';
import { Badge, Card } from './ui';

/**
 * Read-only views of a submitted attempt, shared by the instant result, the
 * "My Results" page and the staff grading screen.
 */

export function verdictOf(attempt: Pick<QuizResult, 'status' | 'passed'>): {
  label: string;
  tone: 'success' | 'warning' | 'brand';
} {
  if (attempt.status === 'pending_review') return { label: 'Awaiting review', tone: 'brand' };
  return attempt.passed ? { label: 'Passed', tone: 'success' } : { label: 'Not passed yet', tone: 'warning' };
}

export function ScoreRing({ percentage, pending = false }: { percentage: number; pending?: boolean }) {
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (Math.min(100, Math.max(0, percentage)) / 100) * circumference;

  return (
    <div className="relative grid h-16 w-16 shrink-0 place-items-center">
      <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="32" cy="32" r={radius} fill="none" strokeWidth="6" className="stroke-slate-200 dark:stroke-slate-800" />
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className={pending ? 'stroke-sky-500' : percentage >= 60 ? 'stroke-emerald-500' : 'stroke-amber-500'}
        />
      </svg>
      <span className="text-sm font-bold text-slate-900 dark:text-white">{percentage}%</span>
    </div>
  );
}

export function AttemptVerdict({ attempt }: { attempt: QuizResult }) {
  const verdict = verdictOf(attempt);
  const pending = attempt.status === 'pending_review';

  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-4">
        <ScoreRing percentage={attempt.percentage} pending={pending} />
        <div>
          <p className="text-sm text-slate-500 dark:text-slate-400">{pending ? 'Score so far' : 'Your score'}</p>
          <p className="text-2xl font-semibold text-slate-900 dark:text-white">
            {attempt.score} / {attempt.totalQuestions}
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-400">pass mark {attempt.passingScore}%</p>
        </div>
      </div>

      <div className="flex flex-col items-end gap-1">
        <Badge tone={verdict.tone}>{verdict.label}</Badge>
        {pending ? (
          <p className="max-w-xs text-right text-xs text-slate-500">
            {attempt.pendingCount} written answer{attempt.pendingCount === 1 ? '' : 's'} will be marked by your
            instructor.
          </p>
        ) : null}
      </div>
    </div>
  );
}

const rowBadge = (answer: GradedAnswer) => {
  if (answer.isCorrect === null) return <Badge tone="brand">Awaiting review</Badge>;
  return answer.isCorrect ? <Badge tone="success">Correct</Badge> : <Badge tone="danger">Wrong</Badge>;
};

export function AnswerRow({ answer, children }: { answer: GradedAnswer; children?: React.ReactNode }) {
  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <p className="whitespace-pre-line text-sm font-semibold text-slate-900 dark:text-white">
          {answer.questionIndex + 1}. {answer.prompt}
        </p>
        {rowBadge(answer)}
      </div>

      {answer.type === 'written' ? (
        <div className="mt-3 space-y-2 text-sm">
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800/50">
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-400">Answer</p>
            <p className="whitespace-pre-line text-slate-700 dark:text-slate-300">
              {answer.answerText || <span className="italic text-slate-400">No answer given</span>}
            </p>
          </div>
          {answer.feedback ? (
            <p className="rounded-lg bg-brand-50 px-3 py-2 text-brand-800 dark:bg-brand-950/30 dark:text-brand-300">
              <span className="font-semibold">Feedback: </span>
              {answer.feedback}
            </p>
          ) : null}
        </div>
      ) : (
        <ul className="mt-3 space-y-1.5 text-sm">
          {answer.options.map((option, optionIndex) => {
            const isAnswerKey = optionIndex === answer.correctIndex;
            const isPicked = optionIndex === answer.selectedIndex;

            return (
              <li
                key={optionIndex}
                className={`rounded-lg border px-3 py-1.5 ${
                  isAnswerKey
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-400'
                    : isPicked
                      ? 'border-red-200 bg-red-50 text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400'
                      : 'border-transparent text-slate-600 dark:text-slate-400'
                }`}
              >
                {option}
                {isAnswerKey ? <span className="ml-2 text-xs font-medium">✓ correct answer</span> : null}
                {isPicked && !isAnswerKey ? <span className="ml-2 text-xs font-medium">your answer</span> : null}
              </li>
            );
          })}
          {answer.selectedIndex === null ? (
            <li className="text-xs text-slate-500">This question was left unanswered.</li>
          ) : null}
        </ul>
      )}

      {answer.explanation ? (
        <p className="mt-3 whitespace-pre-line rounded-lg bg-brand-50 px-3 py-2 text-sm text-brand-800 dark:bg-brand-950/30 dark:text-brand-300">
          <span className="font-semibold">Explanation: </span>
          {answer.explanation}
        </p>
      ) : null}

      {children}
    </div>
  );
}

export function AnswerReview({ review }: { review: GradedAnswer[] }) {
  return (
    <div className="space-y-4">
      {review.map((answer) => (
        <Card key={answer.questionIndex} className="p-5">
          <AnswerRow answer={answer} />
        </Card>
      ))}
    </div>
  );
}
