import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { getCourse, getMyCourseProgress } from '@frontend/lib/data';
import { getSession } from '@frontend/lib/session';
import { canManageCourse } from '@frontend/lib/can';
import { isStudent } from '@shared/roles';
import { plural, toParagraphs } from '@frontend/lib/format';
import { EnrollButton } from '@frontend/components/enroll-button';
import { ProgressBar } from '@frontend/components/progress-bar';
import { Badge, Card, LinkButton } from '@frontend/components/ui';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const course = await getCourse(slug);
  return { title: course?.title ?? 'Course' };
}

export default async function CourseDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;

  const [course, user] = await Promise.all([getCourse(slug), getSession()]);
  if (!course) notFound();

  // A 403 from the API comes back as null, which is exactly "not enrolled".
  const myProgress = isStudent(user?.role) ? await getMyCourseProgress(slug) : null;
  const manageable = canManageCourse(user, course);

  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_20rem]">
      <div>
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-sm text-slate-400 font-medium" aria-label="Breadcrumb">
          <Link href="/courses" className="transition-colors hover:text-brand-600 dark:hover:text-brand-400">
            Courses
          </Link>
          <span>/</span>
          <span className="text-slate-600 dark:text-slate-300">{course.title}</span>
        </nav>

        {/* Title */}
        <h1
          className="mt-4 text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl"
          style={{ fontFamily: 'Space Grotesk, sans-serif' }}
        >
          {course.title}
        </h1>

        {/* Meta badges */}
        <p className="mt-4 flex flex-wrap items-center gap-2 text-sm text-slate-600 dark:text-slate-400">
          <span className="font-medium mr-2">
            {course.owner
              ? `Taught by ${course.owner.fullName || course.owner.username}`
              : 'No instructor assigned'}
          </span>
          <Badge>{plural(course.lessonCount, 'lesson')}</Badge>
          {course.hasQuiz ? <Badge tone="success">Quiz included</Badge> : null}
          <Badge>{plural(course.enrollmentCount, 'student')}</Badge>
        </p>

        {/* Description */}
        {course.description ? (
          <div className="mt-6 space-y-4 text-slate-700 dark:text-slate-300 leading-relaxed text-base">
            {toParagraphs(course.description).map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>
        ) : null}

        {/* Lessons List */}
        <section className="mt-12 border-t border-slate-200 dark:border-slate-800 pt-8">
          <h2
            className="text-xl font-bold text-slate-900 dark:text-white"
            style={{ fontFamily: 'Space Grotesk, sans-serif' }}
          >
            Lessons
          </h2>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            {myProgress || manageable
              ? 'Lessons are taken in order.'
              : 'Enroll to open the lessons and track your progress.'}
          </p>

          {course.lessons.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-slate-300 bg-slate-50/50 dark:border-slate-700 dark:bg-slate-900/50 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No lessons have been added to this course yet.
            </div>
          ) : (
            <ol className="mt-6 space-y-3">
              {course.lessons.map((lesson, index) => {
                const done = myProgress?.progress.completedLessonIds.includes(lesson.id) ?? false;

                return (
                  <li key={lesson.id}>
                    <div className="flex items-center gap-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-4 shadow-sm transition-shadow hover:shadow-md hover:border-brand-200 dark:hover:border-brand-800">
                      <div
                        className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl text-sm font-bold shadow-inner ${done ? 'text-white' : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}
                        style={done ? { background: 'linear-gradient(135deg, #10b981, #059669)' } : undefined}
                      >
                        {done ? '✓' : index + 1}
                      </div>

                      <span className="flex-1 font-semibold text-slate-800 dark:text-slate-200" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                        {myProgress ? (
                          <Link href={`/learn/${course.slug}/lessons/${lesson.id}`} className="transition-colors hover:text-brand-600 dark:hover:text-brand-400">
                            {lesson.title}
                          </Link>
                        ) : (
                          lesson.title
                        )}
                      </span>

                      <div className="flex gap-2">
                        {lesson.hasVideo ? <Badge>Video</Badge> : null}
                        {done ? <Badge tone="success">Completed</Badge> : null}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>

      {/* Sidebar */}
      <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
        {course.coverImageUrl ? (
          <div className="overflow-hidden rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={course.coverImageUrl} alt="" className="h-48 w-full object-cover" />
          </div>
        ) : null}

        <Card className="p-6 shadow-sm border-brand-100 dark:border-brand-900/50 bg-gradient-to-br from-white to-brand-50 dark:from-slate-900 dark:to-brand-950/20">
          {myProgress ? (
            <div className="space-y-5">
              <ProgressBar progress={myProgress.progress} />
              <LinkButton href={`/learn/${course.slug}`} className="w-full shadow-md">
                {myProgress.progress.completed > 0 ? 'Continue learning' : 'Start learning'}
              </LinkButton>
            </div>
          ) : isStudent(user?.role) ? (
            <div className="space-y-4">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300 leading-relaxed">
                Enroll to unlock the lessons, mark your progress and take the quiz.
              </p>
              <div className="shadow-md rounded-lg">
                <EnrollButton courseId={course.id} slug={course.slug} />
              </div>
            </div>
          ) : user ? (
            <div className="space-y-4">
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                Only students enroll in courses. Your role is for building and managing them.
              </p>
              {manageable ? (
                <LinkButton href={`/manage/courses/${course.id}`} variant="secondary" className="w-full">
                  Edit this course
                </LinkButton>
              ) : null}
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">Sign in as a student to enroll in this course.</p>
              <LinkButton href={`/login?next=/courses/${course.slug}`} className="w-full">
                Log in to enroll
              </LinkButton>
              <LinkButton href="/register" variant="secondary" className="w-full">
                Create an account
              </LinkButton>
            </div>
          )}
        </Card>
      </aside>
    </div>
  );
}
