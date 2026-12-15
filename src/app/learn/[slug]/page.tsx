import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { getMyCourseProgress } from '@frontend/lib/data';
import { requireRole } from '@frontend/lib/session';
import { ROLES } from '@shared/roles';
import { formatDateTime } from '@frontend/lib/format';
import { ProgressBar } from '@frontend/components/progress-bar';
import { Badge, Card, LinkButton, PageHeader } from '@frontend/components/ui';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const progress = await getMyCourseProgress(slug);
  return { title: progress?.course.title ?? 'Learn' };
}

export default async function LearnCoursePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await requireRole([ROLES.STUDENT]);

  const data = await getMyCourseProgress(slug);
  if (!data) redirect(`/courses/${slug}`);

  const { course, lessons, progress, latestAttempt } = data;
  const completed = new Set(progress.completedLessonIds);
  const nextLesson = lessons.find((lesson) => !completed.has(lesson.id)) ?? lessons[0];

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_20rem]">
      <div>
        <PageHeader
          title={course.title}
          description="Work through the lessons in order and mark each one complete as you go."
        />

        {lessons.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/50 dark:border-slate-700 dark:bg-slate-900/50 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            The instructor has not added any lessons yet.
          </div>
        ) : (
          <ol className="mt-6 space-y-3">
            {lessons.map((lesson, index) => {
              const done = completed.has(lesson.id);

              return (
                <li key={lesson.id}>
                  <Link
                    href={`/learn/${course.slug}/lessons/${lesson.id}`}
                    className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 p-4 shadow-sm transition-all hover:shadow-md hover:border-brand-300 dark:hover:border-brand-800 hover:bg-brand-50/30 dark:hover:bg-slate-800/80 group"
                  >
                    <div
                      className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-sm font-bold shadow-inner transition-colors ${done ? 'text-white' : 'bg-slate-50 text-slate-600 dark:bg-slate-800 dark:text-slate-400'}`}
                      style={
                        done
                          ? { background: 'linear-gradient(135deg, #10b981, #059669)', color: 'white' }
                          : undefined
                      }
                    >
                      {done ? '✓' : index + 1}
                    </div>

                    <span className="flex-1 font-semibold text-slate-800 dark:text-slate-200 group-hover:text-brand-700 dark:group-hover:text-brand-400 transition-colors" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                      {lesson.title}
                    </span>

                    <div className="flex gap-2">
                      {lesson.hasVideo ? <Badge>Video</Badge> : null}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ol>
        )}
      </div>

      <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
        <Card className="p-6 shadow-sm border-brand-100 dark:border-brand-900/50 bg-gradient-to-br from-white to-brand-50 dark:from-slate-900 dark:to-brand-950/20">
          <div className="space-y-5">
            <ProgressBar progress={progress} />

            {nextLesson ? (
              <LinkButton href={`/learn/${course.slug}/lessons/${nextLesson.id}`} className="w-full shadow-md">
                {progress.completed === 0
                  ? 'Start first lesson'
                  : progress.completed === progress.total
                    ? 'Review lessons'
                    : 'Continue where you left off'}
              </LinkButton>
            ) : null}

            <LinkButton href={`/courses/${course.slug}`} variant="ghost" size="sm" className="w-full">
              View public course page
            </LinkButton>
          </div>
        </Card>

        {course.hasQuiz ? (
          <Card className="p-6 shadow-sm border-amber-100 dark:border-amber-900/50 bg-gradient-to-br from-white to-amber-50 dark:from-slate-900 dark:to-amber-950/20">
            <div className="space-y-4">
              <h2 className="font-bold text-slate-900 dark:text-white" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>Course quiz</h2>

              {latestAttempt ? (
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  Last attempt: <span className="font-bold text-slate-900 dark:text-white">{latestAttempt.percentage}%</span>{' '}
                  ({latestAttempt.score}/{latestAttempt.totalQuestions}) on{' '}
                  {formatDateTime(latestAttempt.submittedAt)}.
                  {latestAttempt.status === 'pending_review' ? (
                    <span className="mt-1 block text-xs font-medium text-sky-600 dark:text-sky-400">
                      Written answers are awaiting your instructor&apos;s review.
                    </span>
                  ) : null}
                </p>
              ) : (
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  MCQ answers are graded the moment you submit; written answers are marked by your instructor.
                </p>
              )}

              <LinkButton href={`/learn/${course.slug}/quiz`} variant="secondary" className="w-full">
                {latestAttempt ? 'Retake the quiz' : 'Take the quiz'}
              </LinkButton>
            </div>
          </Card>
        ) : null}
      </aside>
    </div>
  );
}
