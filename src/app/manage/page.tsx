import type { Metadata } from 'next';
import Link from 'next/link';

import { listStaffCourses } from '@frontend/lib/data';
import { requireRole } from '@frontend/lib/session';
import { ROLES, STAFF_ROLES } from '@shared/roles';
import { plural } from '@frontend/lib/format';
import { ManageNav } from '@frontend/components/manage-nav';
import { Badge, EmptyState, LinkButton, PageHeader } from '@frontend/components/ui';
import { canManageBlog } from '@shared/roles';

export const metadata: Metadata = { title: 'Manage courses' };

/**
 * The staff course library.
 */
export default async function ManageCoursesPage() {
  const user = await requireRole(STAFF_ROLES);
  const courses = await listStaffCourses();
  const isInstructor = user.role === ROLES.INSTRUCTOR;

  return (
    <div>

      <PageHeader
        title={isInstructor ? 'My Teaching' : 'Courses'}
        description={
          isInstructor
            ? 'The courses you own. Edit your own courses and track your students.'
            : 'Every course on the platform. Create, edit and check student progress.'
        }
        actions={<LinkButton href="/manage/courses/new">+ New course</LinkButton>}
      />

      {courses.length === 0 ? (
        <EmptyState
          title="No courses yet"
          description="Create your first course, then add lessons and a quiz to it."
          action={<LinkButton href="/manage/courses/new">New course</LinkButton>}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[46rem] text-left text-sm">
              <thead
                className="text-xs font-semibold tracking-wider uppercase bg-gradient-to-br from-brand-50 to-brand-100 dark:from-slate-900/80 dark:to-brand-950/30 text-brand-700 dark:text-brand-400"
              >
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Course</th>
                  <th className="px-5 py-3.5 font-semibold">Lessons</th>
                  <th className="px-5 py-3.5 font-semibold">Students</th>
                  <th className="px-5 py-3.5 font-semibold">Quiz</th>
                  <th className="px-5 py-3.5 font-semibold">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {courses.map((course) => (
                  <tr key={course.id} className="align-middle transition-colors hover:bg-brand-50/20 dark:hover:bg-slate-800/50">
                    <td className="px-5 py-4">
                      <Link
                        href={`/manage/courses/${course.id}`}
                        className="font-semibold text-slate-900 dark:text-white transition-colors hover:text-brand-700 dark:hover:text-brand-400"
                        style={{ fontFamily: 'Space Grotesk, sans-serif' }}
                      >
                        {course.title}
                      </Link>
                      <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
                        {course.owner
                          ? `Instructor: ${course.owner.fullName || course.owner.username}`
                          : 'No instructor'}
                      </p>
                    </td>

                    <td className="px-5 py-4 text-slate-600 dark:text-slate-300">{course.lessonCount}</td>
                    <td className="px-5 py-4 text-slate-600 dark:text-slate-300">{course.enrollmentCount}</td>

                    <td className="px-5 py-4">
                      {course.hasQuiz ? <Badge tone="success">Ready</Badge> : <Badge>None</Badge>}
                    </td>

                    <td className="px-5 py-4">
                      <div className="flex flex-wrap justify-end gap-2">
                        <LinkButton href={`/manage/courses/${course.id}`} variant="secondary" size="sm">
                          Edit
                        </LinkButton>
                        <LinkButton href={`/manage/courses/${course.id}/quiz`} variant="secondary" size="sm">
                          Quiz
                        </LinkButton>
                        <LinkButton
                          href={`/manage/courses/${course.id}/students`}
                          variant="secondary"
                          size="sm"
                        >
                          Students
                        </LinkButton>
                        <LinkButton href={`/courses/${course.slug}`} variant="ghost" size="sm">
                          View ↗
                        </LinkButton>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {courses.length > 0 ? (
            <div className="border-t border-slate-100 dark:border-slate-800 px-5 py-3">
              <p className="text-xs text-slate-400 dark:text-slate-500">{plural(courses.length, 'course')} in your library.</p>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
