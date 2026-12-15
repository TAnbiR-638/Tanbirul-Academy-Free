import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';

import { getCourseStudentProgress } from '@frontend/lib/data';
import { requireRole } from '@frontend/lib/session';
import { STAFF_ROLES } from '@shared/roles';
import { formatDate } from '@frontend/lib/format';
import { CourseManageTabs } from '@frontend/components/course-manage-tabs';
import { ProgressBar } from '@frontend/components/progress-bar';
import { Badge, EmptyState, LinkButton, PageHeader } from '@frontend/components/ui';
import { canManageCourse } from '@frontend/lib/can';

export const metadata: Metadata = { title: 'Student progress' };

/**
 * Per-student progress for one course.
 */
export default async function CourseStudentsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireRole(STAFF_ROLES);

  const report = await getCourseStudentProgress(id);
  if (!report) notFound();

  const { course, students } = report;
  const finished = students.filter((row) => row.progress.percentage === 100).length;

  return (
    <div>
      <PageHeader
        title={`Students · ${course.title}`}
        description={`${students.length} enrolled · ${finished} of ${students.length} finished all ${course.totalLessons} lessons`}
      />

      <CourseManageTabs courseId={course.id} />

      {students.length === 0 ? (
        <EmptyState
          title="Nobody has enrolled yet"
          description="Progress shows up here as soon as students join the course."
          action={
            <LinkButton href={`/courses/${course.slug}`} variant="secondary">
              View the course page
            </LinkButton>
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[44rem] text-left text-sm">
              <thead
                className="text-xs font-semibold tracking-wider uppercase bg-gradient-to-br from-brand-50 to-brand-100 dark:from-slate-900/80 dark:to-brand-950/30 text-brand-700 dark:text-brand-400"
              >
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Student</th>
                  <th className="px-5 py-3.5 font-semibold">Enrolled</th>
                  <th className="w-56 px-5 py-3.5 font-semibold">Progress</th>
                  <th className="px-5 py-3.5 font-semibold">Best quiz score</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {students.map((row) => (
                  <tr key={row.student.id} className="transition-colors hover:bg-brand-50/20 dark:hover:bg-slate-800/50">
                    <td className="px-5 py-4">
                      <p className="font-semibold text-slate-900 dark:text-white">
                        {row.student.fullName || row.student.username}
                      </p>
                      <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">{row.student.email}</p>
                    </td>

                    <td className="px-5 py-4 text-slate-500 dark:text-slate-400 text-xs">{formatDate(row.enrolledAt)}</td>

                    <td className="px-5 py-4">
                      <ProgressBar progress={row.progress} size="sm" />
                    </td>

                    <td className="px-5 py-4">
                      {row.quiz ? (
                        <div className="flex flex-col items-start gap-1">
                          <Badge tone={row.quiz.status === 'pending_review' ? 'brand' : row.quiz.percentage >= 60 ? 'success' : 'warning'}>
                            {row.quiz.score}/{row.quiz.totalQuestions} · {row.quiz.percentage}%
                          </Badge>
                          {row.pendingReviews > 0 ? (
                            <a
                              href={`/manage/courses/${course.id}/grading`}
                              className="text-xs font-medium text-brand-600 hover:underline dark:text-brand-400"
                            >
                              {row.pendingReviews} awaiting marks →
                            </a>
                          ) : null}
                          <span className="text-xs text-slate-400 dark:text-slate-500">{formatDate(row.quiz.submittedAt)}</span>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 dark:text-slate-500">Not attempted</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800 px-5 py-3">
            <p className="text-xs text-slate-400 dark:text-slate-500">
              {students.length} student{students.length !== 1 ? 's' : ''} ·{' '}
              {finished} completed · avg.{' '}
              {students.length > 0
                ? Math.round(students.reduce((s, r) => s + r.progress.percentage, 0) / students.length)
                : 0}% progress
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
