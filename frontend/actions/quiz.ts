'use server';

import { ApiError, apiFetch, refreshPages } from '@frontend/lib/api';
import { requireRole } from '@frontend/lib/session';
import { ROLES, STAFF_ROLES } from '@shared/roles';
import type { ActionState, QuestionType, QuizForStaff, QuizResult, StoredAttempt } from '@frontend/lib/types';

export type QuizDraft = {
  title: string;
  passingScore: number;
  questions: {
    type: QuestionType;
    prompt: string;
    options: string[];
    correctIndex: number | null;
    modelAnswer: string;
    explanation: string;
  }[];
};

/** Per question: an option index (MCQ), the typed text (written), or null. */
export type SubmittedAnswer = number | string | null;

/**
 * The quiz editor is a stateful client component, so its action takes a typed
 * payload instead of FormData. Validation still happens in the API - this
 * only shapes the request.
 */
export async function saveQuizAction(courseId: string, draft: QuizDraft): Promise<ActionState> {
  await requireRole(STAFF_ROLES);

  try {
    await apiFetch<{ data: QuizForStaff }>(`/courses/${courseId}/quiz`, {
      method: 'PUT',
      body: draft,
    });
  } catch (error) {
    return {
      ok: false,
      message: error instanceof ApiError ? error.message : 'Could not save the quiz',
    };
  }

  refreshPages();
  return { ok: true, message: 'Quiz saved' };
}

export async function deleteQuizAction(courseId: string): Promise<ActionState> {
  await requireRole(STAFF_ROLES);

  try {
    await apiFetch(`/courses/${courseId}/quiz`, { method: 'DELETE' });
  } catch (error) {
    return {
      ok: false,
      message: error instanceof ApiError ? error.message : 'Could not delete the quiz',
    };
  }

  refreshPages();
  return { ok: true, message: 'Quiz deleted' };
}

/**
 * Submitting a quiz sends only the picked option indexes and written text. The
 * score comes back from the API, which is the only place that knows the answers.
 */
export async function submitQuizAction(
  courseId: string,
  answers: SubmittedAnswer[]
): Promise<{ ok: true; result: QuizResult } | { ok: false; message: string }> {
  await requireRole([ROLES.STUDENT]);

  try {
    const response = await apiFetch<{ data: QuizResult }>(`/courses/${courseId}/quiz/submit`, {
      method: 'POST',
      body: { answers },
    });

    refreshPages();
    return { ok: true, result: response.data };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof ApiError ? error.message : 'Could not submit the quiz',
    };
  }
}

export type WrittenMark = { questionIndex: number; correct: boolean; feedback: string };

/**
 * Marking the written answers of one attempt. The API re-checks that the caller
 * may manage the attempt's course and recomputes the score from every row.
 */
export async function gradeAttemptAction(
  attemptId: string,
  courseId: string,
  grades: WrittenMark[]
): Promise<{ ok: true; attempt: StoredAttempt } | { ok: false; message: string }> {
  await requireRole(STAFF_ROLES);

  if (grades.length === 0) return { ok: false, message: 'Mark at least one answer first' };

  try {
    const response = await apiFetch<{ data: StoredAttempt }>(`/quiz-attempts/${attemptId}/grade`, {
      method: 'PUT',
      body: { grades },
    });

    refreshPages();
    return { ok: true, attempt: response.data };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof ApiError ? error.message : 'Could not save the marks',
    };
  }
}
