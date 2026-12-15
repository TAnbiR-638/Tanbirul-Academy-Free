'use server';

import { ApiError, apiFetch, refreshPages } from '@frontend/lib/api';
import { requireRole } from '@frontend/lib/session';
import { STAFF_ROLES } from '@shared/roles';
import type { ActionState } from '@frontend/lib/types';

const asString = (value: FormDataEntryValue | null) => (typeof value === 'string' ? value.trim() : '');

const failure = (error: unknown, fallback: string): ActionState => ({
  ok: false,
  message: error instanceof ApiError ? error.message : fallback,
});

export async function createLessonAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole(STAFF_ROLES);

  const courseId = asString(formData.get('courseId'));
  const title = asString(formData.get('title'));

  if (!courseId) return { ok: false, message: 'Missing course reference' };
  if (!title) return { ok: false, message: 'A lesson title is required' };

  try {
    await apiFetch('/lessons', {
      method: 'POST',
      body: {
        courseId,
        title,
        content: asString(formData.get('content')),
        videoUrl: asString(formData.get('videoUrl')),
      },
    });
  } catch (error) {
    return failure(error, 'Could not add the lesson');
  }

  refreshPages();
  return { ok: true, message: `Lesson "${title}" added` };
}

export async function updateLessonAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole(STAFF_ROLES);

  const courseId = asString(formData.get('courseId'));
  const lessonId = asString(formData.get('lessonId'));
  const title = asString(formData.get('title'));

  if (!lessonId) return { ok: false, message: 'Missing lesson reference' };
  if (!title) return { ok: false, message: 'A lesson title is required' };

  const order = Number(asString(formData.get('order')));

  try {
    await apiFetch(`/lessons/${lessonId}`, {
      method: 'PUT',
      body: {
        title,
        content: asString(formData.get('content')),
        videoUrl: asString(formData.get('videoUrl')),
        order: Number.isFinite(order) && order > 0 ? order : undefined,
      },
    });
  } catch (error) {
    return failure(error, 'Could not save the lesson');
  }

  refreshPages();
  return { ok: true, message: 'Lesson saved' };
}

export async function deleteLessonAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole(STAFF_ROLES);

  const courseId = asString(formData.get('courseId'));
  const lessonId = asString(formData.get('lessonId'));

  if (!lessonId) return { ok: false, message: 'Missing lesson reference' };

  try {
    await apiFetch(`/lessons/${lessonId}`, { method: 'DELETE' });
  } catch (error) {
    return failure(error, 'Could not delete the lesson');
  }

  refreshPages();
  return { ok: true, message: 'Lesson deleted' };
}
