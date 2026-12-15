import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { getMyCourseProgress, getQuizForStudent } from '@frontend/lib/data';
import { requireRole } from '@frontend/lib/session';
import { ROLES } from '@shared/roles';
import { QuizForm } from '@frontend/components/quiz-form';
import { EmptyState, LinkButton } from '@frontend/components/ui';

export const metadata: Metadata = { title: 'Course quiz' };

/**
 * The quiz page. The questions arrive without the answer key, and the score is
 * produced by the API on submit.
 */
export default async function QuizPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  await requireRole([ROLES.STUDENT]);

  const [courseProgress, quiz] = await Promise.all([getMyCourseProgress(slug), getQuizForStudent(slug)]);

  if (!courseProgress) redirect(`/courses/${slug}`);

  const { course } = courseProgress;

  return (
    <div className="mx-auto max-w-3xl pb-10">
      {/* Breadcrumb nav */}
      <nav className="flex items-center gap-2 text-sm text-slate-400 font-medium" aria-label="Breadcrumb">
        <Link href={`/learn/${course.slug}`} className="transition-colors hover:text-brand-600 dark:hover:text-brand-400">
          {course.title}
        </Link>
        <span>/</span>
        <span className="text-slate-600 dark:text-slate-300">
          Quiz
        </span>
      </nav>

      {/* Title */}
      <h1
        className="mt-4 mb-8 text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl"
        style={{ fontFamily: 'Space Grotesk, sans-serif' }}
      >
        {quiz?.title ?? 'Course quiz'}
      </h1>

      {quiz && quiz.questions.length > 0 ? (
        <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-8 shadow-sm">
          <div className="mb-6 rounded-2xl border border-brand-200 dark:border-brand-900/50 bg-brand-50/50 dark:bg-brand-950/20 px-5 py-4 text-sm text-brand-900 dark:text-brand-300">
            <span className="mr-2 font-bold text-brand-600 dark:text-brand-400">ℹ️ Important:</span>
            Your score will be recorded as soon as you submit. Read the options carefully!
          </div>
          <QuizForm courseId={course.slug} quiz={quiz} />
        </div>
      ) : (
        <EmptyState
          title="This course has no quiz yet"
          description="Once the instructor adds one, it will show up here."
          action={<LinkButton href={`/learn/${course.slug}`}>Back to the lessons</LinkButton>}
        />
      )}
    </div>
  );
}
