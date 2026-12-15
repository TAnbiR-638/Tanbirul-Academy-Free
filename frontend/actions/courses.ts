'use server';

import { redirect } from 'next/navigation';

import { ApiError, apiFetch, refreshPages } from '@frontend/lib/api';
import { requireRole } from '@frontend/lib/session';
import { STAFF_ROLES } from '@shared/roles';
import { coverProblem } from '@frontend/lib/cover';
import type { ActionState, CourseDetail } from '@frontend/lib/types';

const asString = (value: FormDataEntryValue | null) => (typeof value === 'string' ? value.trim() : '');

const failure = (error: unknown, fallback: string): ActionState => ({
  ok: false,
  message: error instanceof ApiError ? error.message : fallback,
});

/** The picked cover file, or null. An empty file input still submits a 0-byte File. */
const coverFileFrom = (formData: FormData): File | null => {
  const file = formData.get('coverFile');
  return file instanceof File && file.size > 0 ? file : null;
};

const uploadCover = async (courseId: string, file: File) => {
  const body = new FormData();
  body.append('files', file);
  await apiFetch(`/courses/${courseId}/cover`, { method: 'POST', body });
};

/**
 * The link to save, or undefined to leave the cover alone: a new file is about to
 * replace it, or an uploaded cover is being kept.
 */
const coverLinkFrom = (formData: FormData, file: File | null): string | undefined => {
  if (file) return undefined;
  if (formData.get('removeCover')) return '';
  const link = asString(formData.get('coverImageUrl'));
  return link || !formData.get('hasUploadedCover') ? link : undefined;
};

/**
 * Course mutations. Every action re-checks the role before it calls the API,
 * which checks role + ownership again. The UI guard is a convenience; the two
 * server checks are the actual access control.
 */
export async function createCourseAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole(STAFF_ROLES);

  const title = asString(formData.get('title'));
  if (!title) return { ok: false, message: 'A course title is required' };

  const cover = coverFileFrom(formData);
  const problem = cover && coverProblem(cover);
  if (problem) return { ok: false, message: problem };

  let created: CourseDetail;
  try {
    const response = await apiFetch<{ data: CourseDetail }>('/courses', {
      method: 'POST',
      body: {
        title,
        description: asString(formData.get('description')),
        coverImageUrl: coverLinkFrom(formData, cover),
      },
    });
    created = response.data;
  } catch (error) {
    return failure(error, 'Could not create the course');
  }

  // The course exists from here on, so a failed upload must not look like a
  // failed creation: carry on to its page, which asks for the cover again.
  let coverFailed = false;
  if (cover) {
    try {
      await uploadCover(created.id, cover);
    } catch {
      coverFailed = true;
    }
  }

  refreshPages();
  redirect(`/manage/courses/${created.id}${coverFailed ? '?cover=failed' : ''}`);
}

export async function updateCourseAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole(STAFF_ROLES);

  const courseId = asString(formData.get('courseId'));
  const title = asString(formData.get('title'));

  if (!courseId) return { ok: false, message: 'Missing course reference' };
  if (!title) return { ok: false, message: 'A course title is required' };

  const cover = coverFileFrom(formData);
  const problem = cover && coverProblem(cover);
  if (problem) return { ok: false, message: problem };

  try {
    await apiFetch(`/courses/${courseId}`, {
      method: 'PUT',
      body: {
        title,
        description: asString(formData.get('description')),
        coverImageUrl: coverLinkFrom(formData, cover),
      },
    });
    if (cover) await uploadCover(courseId, cover);
  } catch (error) {
    return failure(error, 'Could not save the course');
  }

  refreshPages();
  return { ok: true, message: 'Course saved' };
}

export async function deleteCourseAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole(STAFF_ROLES);

  const courseId = asString(formData.get('courseId'));
  if (!courseId) return { ok: false, message: 'Missing course reference' };

  try {
    await apiFetch(`/courses/${courseId}`, { method: 'DELETE' });
  } catch (error) {
    return failure(error, 'Could not delete the course');
  }

  refreshPages();
  redirect('/manage');
}
