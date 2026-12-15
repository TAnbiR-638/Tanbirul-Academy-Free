'use server';

import { ApiError, apiFetch, refreshPages } from '@frontend/lib/api';
import { requireRole } from '@frontend/lib/session';
import { ROLES } from '@shared/roles';
import type { Progress } from '@frontend/lib/types';

type ToggleResult =
  | { ok: true; completed: boolean; progress: Progress }
  | { ok: false; message: string };

/**
 * Marking a lesson complete (or undoing it).
 *
 * The client sends only the lesson id and the direction. The API writes or
 * removes one row and recomputes the percentage, then returns it - so the bar
 * the student sees is the same number the database implies, not a local guess.
 */
export async function toggleLessonCompleteAction(
  lessonId: string,
  completed: boolean
): Promise<ToggleResult> {
  await requireRole([ROLES.STUDENT]);

  const endpoint = completed ? '/lesson-progresses/complete' : '/lesson-progresses/uncomplete';

  try {
    const response = await apiFetch<{ data: { completed: boolean; progress: Progress } }>(endpoint, {
      method: 'POST',
      body: { lessonId },
    });

    refreshPages();

    return { ok: true, completed: response.data.completed, progress: response.data.progress };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof ApiError ? error.message : 'Could not update your progress',
    };
  }
}
