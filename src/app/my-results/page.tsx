import type { Metadata } from 'next';
import Link from 'next/link';

import { listMyAttempts } from '@frontend/lib/data';
import { requireRole } from '@frontend/lib/session';
import { ROLES } from '@shared/roles';
import { formatDateTime } from '@frontend/lib/format';
import { AnswerRow, ScoreRing, verdictOf } from '@frontend/components/answer-review';
import { Badge, EmptyState, LinkButton, PageHeader, StatCard } from '@frontend/components/ui';

export const metadata: Metadata = { title: 'My Results' };

/**
 * Stored quiz attempts. Each one keeps the graded answers, so a result can be
 * opened again long after it was submitted - including the marks and feedback
 * an instructor gave on written answers later.
 */
export default async function MyResultsPage() {
  await requireRole([ROLES.STUDENT]);
  const attempts = await listMyAttempts();

  const graded = attempts.filter((attempt) => attempt.status === 'graded');
  const pending = attempts.length - graded.length;
  const best = graded.length > 0 ? Math.max(...graded.map((a) => a.percentage)) : null;
  const avg =
    graded.length > 0 ? Math.round(graded.reduce((sum, a) => sum + a.percentage, 0) / graded.length) : null;

  return (
    <div>
      <PageHeader title="My Results" description="Every quiz and exam you have submitted, newest first." />

      {attempts.length === 0 ? (
        <EmptyState
          title="No quiz attempts yet"
          description="Take a course quiz and your score will show up here."
          action={<LinkButton href="/my-courses">Go to my courses</LinkButton>}
        />
      ) : (
        <>
          <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Attempts" value={attempts.length} />
            <StatCard label="Best score" value={best === null ? '—' : `${best}%`} hint="Fully graded attempts" />
            <StatCard label="Average" value={avg === null ? '—' : `${avg}%`} hint="Fully graded attempts" />
            <StatCard label="Awaiting review" value={pending} hint="Written answers not marked yet" />
          </div>

          <div className="space-y-4">
            {attempts.map((attempt) => {
              const verdict = verdictOf(attempt);
              const correct = attempt.review.filter((answer) => answer.isCorrect === true).length;

              return (
                <div
                  key={attempt.id}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition-shadow hover:shadow-md dark:border-slate-800 dark:bg-slate-900/80"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4 p-5">
                    <div className="flex items-center gap-4">
                      <ScoreRing percentage={attempt.percentage} pending={attempt.status === 'pending_review'} />
                      <div>
                        <h2 className="font-bold text-slate-900 dark:text-white">{attempt.courseTitle ?? 'Course'}</h2>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {formatDateTime(attempt.submittedAt)} · {attempt.score} of {attempt.totalQuestions} marks ·
                          pass mark {attempt.passingScore}%
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <Badge tone={verdict.tone}>{verdict.label}</Badge>
                      {attempt.courseSlug || attempt.courseId ? (
                        <Link
                          href={`/learn/${attempt.courseSlug ?? attempt.courseId}/quiz`}
                          className="text-xs font-semibold text-brand-600 transition-colors hover:text-brand-700 dark:text-brand-400"
                        >
                          Retake →
                        </Link>
                      ) : null}
                    </div>
                  </div>

                  {attempt.review.length > 0 ? (
                    <details className="group border-t border-slate-100 dark:border-slate-800">
                      <summary className="cursor-pointer select-none px-5 py-3 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200">
                        Review answers ({correct}/{attempt.review.length} correct
                        {attempt.pendingCount > 0 ? `, ${attempt.pendingCount} awaiting review` : ''})
                      </summary>

                      <div className="space-y-5 px-5 pb-5 pt-2">
                        {attempt.review.map((answer) => (
                          <AnswerRow key={answer.questionIndex} answer={answer} />
                        ))}
                      </div>
                    </details>
                  ) : null}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
