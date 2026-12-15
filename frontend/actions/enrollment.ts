'use server';

import { redirect } from 'next/navigation';

import { ApiError, apiFetch, refreshPages } from '@frontend/lib/api';
import { requireRole } from '@frontend/lib/session';
import { ROLES } from '@shared/roles';
import type { ActionState } from '@frontend/lib/types';

/**
 * Enrollment is student-only. `courseId` may be a slug or an id - the
 * API resolves either, and takes the student from the JWT rather than the
 * form, so nobody can enroll somebody else.
 */
export async function enrollAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole([ROLES.STUDENT]);

  const courseId = formData.get('courseId');
  const slug = formData.get('slug');

  if (typeof courseId !== 'string' || !courseId) {
    return { ok: false, message: 'Missing course reference' };
  }

  try {
    await apiFetch('/enrollments', { method: 'POST', body: { courseId } });
  } catch (error) {
    return {
      ok: false,
      message: error instanceof ApiError ? error.message : 'Could not enroll you in this course',
    };
  }

  refreshPages();
  redirect(`/learn/${typeof slug === 'string' && slug ? slug : courseId}`);
}
