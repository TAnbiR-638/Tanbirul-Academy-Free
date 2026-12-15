import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';

import { getCourse, getLesson } from '@frontend/lib/data';
import { requireRole } from '@frontend/lib/session';
import { STAFF_ROLES } from '@shared/roles';
import { canManageCourse } from '@frontend/lib/can';
import { deleteCourseAction } from '@frontend/actions/courses';
import { ActionForm } from '@frontend/components/action-form';
import { CourseForm } from '@frontend/components/course-form';
import { CourseManageTabs } from '@frontend/components/course-manage-tabs';
import { LessonEditor } from '@frontend/components/lesson-editor';
import { Alert, Card, PageHeader, SectionTitle } from '@frontend/components/ui';
import type { LessonDetail } from '@frontend/lib/types';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const course = await getCourse(id);
  return { title: course ? `Edit ${course.title}` : 'Edit course' };
}

/**
 * Course editor: the course fields, its lessons, and deletion.
 */
export default async function EditCoursePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ cover?: string }>;
}) {
  const { id } = await params;
  const { cover } = await searchParams;
  const user = await requireRole(STAFF_ROLES);
  const course = await getCourse(id);

  if (!course) notFound();
  if (!canManageCourse(user, course)) redirect('/manage');

  // The list endpoint returns lesson summaries; the editor needs the bodies too.
  const lessons = (await Promise.all(course.lessons.map((lesson) => getLesson(lesson.id)))).filter(
    (lesson): lesson is LessonDetail => lesson !== null
  );

  return (
    <div>
      <PageHeader title={course.title} description={`/courses/${course.slug}`} />

      <CourseManageTabs courseId={course.id} />

      {cover === 'failed' && !course.coverImageUrl ? (
        <Alert tone="error" className="mb-6">
          The course was created, but its cover image could not be uploaded. Please add it again below.
        </Alert>
      ) : null}

      <div className="grid gap-8 lg:grid-cols-[22rem_1fr]">
        <div className="space-y-6">
          <Card className="p-6 shadow-sm hover:shadow-md transition-shadow">
            <SectionTitle>Course details</SectionTitle>
            <CourseForm course={course} />
          </Card>

          <Card className="p-6 border-red-200 dark:border-red-900/50 bg-red-50/30 dark:bg-red-950/20">
            <SectionTitle hint="Enrollments, progress, the quiz and its attempts go with it.">
              Danger zone
            </SectionTitle>

            <ActionForm
              action={deleteCourseAction}
              fields={{ courseId: course.id }}
              submitLabel="Delete course"
              pendingLabel="Deleting…"
              variant="danger"
              size="md"
              confirm={`Delete "${course.title}" and everything in it? This cannot be undone.`}
            />
          </Card>
        </div>

        <div>
          <SectionTitle hint="Students work through these in order.">Lessons</SectionTitle>
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
            <LessonEditor courseId={course.id} lessons={lessons} />
          </div>
        </div>
      </div>
    </div>
  );
}
