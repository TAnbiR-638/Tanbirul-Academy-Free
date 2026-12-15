import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';

import { getCourse, getQuizForStaff, listCourseAttempts } from '@frontend/lib/data';
import { requireRole } from '@frontend/lib/session';
import { STAFF_ROLES } from '@shared/roles';
import { canManageCourse } from '@frontend/lib/can';
import { CourseManageTabs } from '@frontend/components/course-manage-tabs';
import { GradingPanel } from '@frontend/components/grading-panel';
import { EmptyState, LinkButton, PageHeader, StatCard } from '@frontend/components/ui';

export const metadata: Metadata = { title: 'Grading' };

/**
 * Every submitted attempt on one course. MCQ answers are already graded;
 * written answers are marked here. The API re-checks ownership on every read and
 * every mark, so an Instructor cannot grade another instructor's course.
 */
export default async function GradingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireRole(STAFF_ROLES);
  const course = await getCourse(id);

  if (!course) notFound();
  if (!canManageCourse(user, course)) redirect('/manage');

  const [attempts, quiz] = await Promise.all([listCourseAttempts(course.id), getQuizForStaff(course.id)]);

  const modelAnswers = Object.fromEntries(
    (quiz?.questions ?? []).map((question) => [question.index, question.modelAnswer])
  );

  const pending = attempts.filter((attempt) => attempt.status === 'pending_review');
  const graded = attempts.length - pending.length;
  // Pending first, so the work to do sits at the top.
  const ordered = [...pending, ...attempts.filter((attempt) => attempt.status !== 'pending_review')];

  return (
    <div>
      <PageHeader
        title={`Grading · ${course.title}`}
        description="MCQ answers are graded automatically. Mark written answers here — the student's score updates as soon as you save."
      />

      <CourseManageTabs courseId={course.id} />

      {attempts.length === 0 ? (
        <EmptyState
          title="No submissions yet"
          description={quiz ? 'Attempts appear here as soon as students submit the quiz.' : 'Add a quiz to this course first.'}
          action={
            quiz ? undefined : <LinkButton href={`/manage/courses/${course.id}/quiz`}>Build the quiz</LinkButton>
          }
        />
      ) : (
        <>
          <div className="mb-8 grid gap-4 sm:grid-cols-3">
            <StatCard label="Submissions" value={attempts.length} />
            <StatCard label="Awaiting marks" value={pending.length} hint="Attempts with unmarked written answers" />
            <StatCard label="Fully graded" value={graded} />
          </div>

          <div className="space-y-4">
            {ordered.map((attempt) => (
              <GradingPanel key={attempt.id} attempt={attempt} courseId={course.id} modelAnswers={modelAnswers} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
