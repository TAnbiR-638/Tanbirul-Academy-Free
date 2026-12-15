import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';

import { getCourse, getQuizForStaff } from '@frontend/lib/data';
import { requireRole } from '@frontend/lib/session';
import { STAFF_ROLES } from '@shared/roles';
import { canManageCourse } from '@frontend/lib/can';
import { CourseManageTabs } from '@frontend/components/course-manage-tabs';
import { QuizEditor } from '@frontend/components/quiz-editor';
import { PageHeader } from '@frontend/components/ui';

export const metadata: Metadata = { title: 'Course quiz' };

/**
 * The quiz builder for one course. Staff receive the questions *with* the answer
 * key here - the student endpoint strips it, and grading only ever happens on the
 * server.
 */
export default async function ManageQuizPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireRole(STAFF_ROLES);
  const course = await getCourse(id);

  if (!course) notFound();
  if (!canManageCourse(user, course)) redirect('/manage');

  const quiz = await getQuizForStaff(course.id);

  return (
    <div>
      <PageHeader
        title={`Quiz · ${course.title}`}
        description="Mix multiple-choice (graded instantly) and written questions (marked by you on the Grading tab)."
      />

      <CourseManageTabs courseId={course.id} />

      <div className="max-w-3xl">
        <QuizEditor courseId={course.id} quiz={quiz} />
      </div>
    </div>
  );
}
