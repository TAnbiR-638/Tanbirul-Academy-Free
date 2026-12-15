import type { Metadata } from 'next';

import { requireRole } from '@frontend/lib/session';
import { STAFF_ROLES } from '@shared/roles';
import { CourseForm } from '@frontend/components/course-form';
import { Card, PageHeader } from '@frontend/components/ui';

export const metadata: Metadata = { title: 'New course' };

/**
 * Creating a course. The owner is taken from the JWT on the server, so an
 * Instructor always ends up owning what they create.
 */
export default async function NewCoursePage() {
  await requireRole(STAFF_ROLES);

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title="New course"
        description="Give the course a title and a short description. Lessons and the quiz come next."
      />

      <Card className="p-6">
        <CourseForm />
      </Card>
    </div>
  );
}
