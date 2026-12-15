import type { Metadata } from 'next';

import { listMyEnrollments } from '@frontend/lib/data';
import { requireRole } from '@frontend/lib/session';
import { ROLES } from '@shared/roles';
import { CourseCard } from '@frontend/components/course-card';
import { EmptyState, LinkButton, PageHeader } from '@frontend/components/ui';

export const metadata: Metadata = { title: 'My Courses' };

/**
 * "My Courses" lists only the courses this student enrolled in, each with their own progress.
 */
export default async function MyCoursesPage() {
  await requireRole([ROLES.STUDENT]);
  const enrollments = await listMyEnrollments();

  return (
    <div>
      <PageHeader
        title="My Courses"
        description="Everything you are enrolled in, with how far you have got."
        actions={
          <LinkButton href="/courses" variant="secondary">
            Find more courses
          </LinkButton>
        }
      />

      {enrollments.length === 0 ? (
        <EmptyState
          title="You are not enrolled in anything yet"
          description="Browse the catalogue and enroll in your first course."
          action={<LinkButton href="/courses">Browse courses</LinkButton>}
        />
      ) : (
        <>
          {/* Summary strip */}
          <div
            className="mb-8 flex flex-wrap gap-6 rounded-2xl p-5 bg-gradient-to-br from-brand-50 to-brand-100/50 border border-brand-200 dark:from-slate-900 dark:to-brand-950/20 dark:border-brand-900/50"
          >
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">Enrolled</p>
              <p className="mt-0.5 text-2xl font-bold text-brand-700 dark:text-brand-400" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                {enrollments.length}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">Completed</p>
              <p className="mt-0.5 text-2xl font-bold text-brand-700 dark:text-brand-400" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                {enrollments.filter((e) => e.progress.percentage === 100).length}
              </p>
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">In progress</p>
              <p className="mt-0.5 text-2xl font-bold text-brand-700 dark:text-brand-400" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                {enrollments.filter((e) => e.progress.percentage > 0 && e.progress.percentage < 100).length}
              </p>
            </div>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {enrollments.map((enrollment) => (
              <CourseCard
                key={enrollment.id}
                course={enrollment.course}
                href={`/learn/${enrollment.course.slug}`}
                progress={enrollment.progress}
                footer={
                  <LinkButton href={`/learn/${enrollment.course.slug}`} size="sm">
                    {enrollment.progress.completed > 0 ? 'Continue' : 'Start learning'}
                  </LinkButton>
                }
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
