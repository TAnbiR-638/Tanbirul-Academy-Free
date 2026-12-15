import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { getLesson, getMyCourseProgress } from '@frontend/lib/data';
import { requireRole } from '@frontend/lib/session';
import { ROLES } from '@shared/roles';
import { toEmbedUrl, toParagraphs } from '@frontend/lib/format';
import { LessonCompleteToggle } from '@frontend/components/lesson-complete-toggle';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; lessonId: string }>;
}): Promise<Metadata> {
  const { lessonId } = await params;
  const lesson = await getLesson(lessonId);
  return { title: lesson?.title ?? 'Lesson' };
}

export default async function LessonPage({
  params,
}: {
  params: Promise<{ slug: string; lessonId: string }>;
}) {
  const { slug, lessonId } = await params;
  await requireRole([ROLES.STUDENT]);

  const [courseProgress, lesson] = await Promise.all([getMyCourseProgress(slug), getLesson(lessonId)]);

  if (!courseProgress) redirect(`/courses/${slug}`);
  if (!lesson) notFound();

  const { course, lessons, progress } = courseProgress;
  const position = lessons.findIndex((item) => item.id === lesson.id);
  // A lesson of another course does not belong under this course's address.
  if (position === -1) notFound();
  const previous = position > 0 ? lessons[position - 1] : null;
  const next = position >= 0 && position < lessons.length - 1 ? lessons[position + 1] : null;
  const embedUrl = lesson.videoUrl ? toEmbedUrl(lesson.videoUrl) : null;

  return (
    <article className="mx-auto max-w-3xl pb-10">
      {/* Top breadcrumb nav */}
      <nav className="flex items-center gap-2 text-sm text-slate-400 font-medium" aria-label="Breadcrumb">
        <Link href={`/learn/${course.slug}`} className="transition-colors hover:text-brand-600 dark:hover:text-brand-400">
          {course.title}
        </Link>
        <span>/</span>
        <span className="text-slate-600 dark:text-slate-300">
          {position >= 0 ? `Lesson ${position + 1} of ${lessons.length}` : 'Lesson'}
        </span>
      </nav>

      {/* Title */}
      <h1
        className="mt-4 text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl"
        style={{ fontFamily: 'Space Grotesk, sans-serif' }}
      >
        {lesson.title}
      </h1>

      {/* Video */}
      {embedUrl ? (
        <div className="mt-8 overflow-hidden rounded-2xl bg-black shadow-lg" style={{ boxShadow: '0 8px 30px rgba(20,184,166,0.15)' }}>
          <div className="relative w-full pt-[56.25%]">
            <iframe
              src={embedUrl}
              title={lesson.title}
              className="absolute inset-0 h-full w-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          </div>
        </div>
      ) : lesson.videoUrl ? (
        <div
          className="mt-8 rounded-2xl border border-brand-200 dark:border-brand-900/50 bg-gradient-to-br from-brand-50 to-brand-100 dark:from-slate-900 dark:to-brand-950/20 p-6 text-center shadow-sm"
        >
          <a
            href={lesson.videoUrl}
            target="_blank"
            rel="noreferrer noopener"
            className="inline-flex items-center gap-2 font-bold text-brand-600 dark:text-brand-400 transition-transform hover:scale-105"
            style={{ fontFamily: 'Space Grotesk, sans-serif' }}
          >
            <span className="text-xl">▶</span> Watch lesson video in a new tab
          </a>
        </div>
      ) : null}

      {/* Body content */}
      <div className="mt-10">
        {lesson.content ? (
          <div className="space-y-6 text-base leading-8 text-slate-700 dark:text-slate-300">
            {toParagraphs(lesson.content).map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500 dark:text-slate-400 italic border-l-2 border-brand-200 dark:border-brand-800 pl-4 py-1">
            This lesson is video only.
          </p>
        )}
      </div>

      {/* Mark complete toggle */}
      <div className="mt-12 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm flex flex-col items-center sm:flex-row sm:justify-between sm:gap-4">
        <div>
          <p className="font-semibold text-slate-900 dark:text-white" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
            Finished watching?
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Mark this lesson as complete to track your progress.
          </p>
        </div>
        <div className="mt-4 sm:mt-0 w-full sm:w-auto">
          <LessonCompleteToggle
            lessonId={lesson.id}
            initialCompleted={progress.completedLessonIds.includes(lesson.id)}
            initialProgress={progress}
          />
        </div>
      </div>

      {/* Pagination block */}
      <nav className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {previous ? (
          <Link
            href={`/learn/${course.slug}/lessons/${previous.id}`}
            className="group flex flex-col items-start rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 transition-shadow hover:shadow-md hover:border-brand-200 dark:hover:border-brand-800 text-left"
          >
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400 group-hover:text-brand-500 dark:group-hover:text-brand-400 transition-colors">Previous Lesson</span>
            <span className="mt-1 font-bold text-slate-800 dark:text-slate-200" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>{previous.title}</span>
          </Link>
        ) : (
          <div className="rounded-2xl border border-slate-100 dark:border-slate-800/50 bg-slate-50 dark:bg-slate-900/50 p-5 flex flex-col items-start">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">Previous</span>
            <span className="mt-1 font-bold text-slate-400 dark:text-slate-600" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>Start of course</span>
          </div>
        )}

        {next ? (
          <Link
            href={`/learn/${course.slug}/lessons/${next.id}`}
            className="group flex flex-col items-end rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 transition-shadow hover:shadow-md hover:border-brand-200 dark:hover:border-brand-800 text-right"
          >
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400 group-hover:text-brand-500 dark:group-hover:text-brand-400 transition-colors">Next Lesson</span>
            <span className="mt-1 font-bold text-slate-800 dark:text-slate-200" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>{next.title}</span>
          </Link>
        ) : course.hasQuiz ? (
          <Link
            href={`/learn/${course.slug}/quiz`}
            className="group flex flex-col items-end rounded-2xl border border-brand-200 dark:border-brand-900/50 bg-gradient-to-br from-brand-50 to-brand-100 dark:from-slate-900 dark:to-brand-950/20 p-5 text-right transition-shadow shadow-sm hover:shadow-md"
          >
            <span className="text-xs font-semibold uppercase tracking-wide text-brand-600 dark:text-brand-400">Ready for a challenge?</span>
            <span className="mt-1 font-bold text-slate-900 dark:text-white" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>Take the course quiz →</span>
          </Link>
        ) : (
          <div className="rounded-2xl border border-slate-100 dark:border-slate-800/50 bg-slate-50 dark:bg-slate-900/50 p-5 flex flex-col items-end">
            <span className="text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">Next</span>
            <span className="mt-1 font-bold text-slate-400 dark:text-slate-600" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>End of course</span>
          </div>
        )}
      </nav>
    </article>
  );
}
