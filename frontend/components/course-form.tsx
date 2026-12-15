'use client';

import { useActionState } from 'react';

import { createCourseAction, updateCourseAction } from '@frontend/actions/courses';
import type { CourseDetail } from '@frontend/lib/types';
import { CoverField } from './cover-field';
import { Alert, Field } from './ui';
import { SubmitButton } from './submit-button';

/**
 * Create / edit a course. The same fields either way, so one component covers
 * both: with a `course` it updates, without one it creates and then redirects to
 * the new course's page.
 */
export function CourseForm({ course }: { course?: CourseDetail }) {
  const [state, formAction] = useActionState(course ? updateCourseAction : createCourseAction, null);

  return (
    <form action={formAction} className="space-y-4">
      {course ? <input type="hidden" name="courseId" value={course.id} /> : null}

      <Field label="Title" htmlFor="title">
        <input
          id="title"
          name="title"
          className="field"
          defaultValue={course?.title ?? ''}
          placeholder="e.g. Modern JavaScript Foundations"
          minLength={3}
          maxLength={120}
          required
        />
      </Field>

      <Field label="Description" htmlFor="description" hint="Shown on the catalogue card and course page.">
        <textarea
          id="description"
          name="description"
          className="field min-h-28"
          defaultValue={course?.description ?? ''}
          placeholder="What will students be able to do after this course?"
        />
      </Field>

      <CoverField course={course} state={state} />

      {state ? <Alert tone={state.ok ? 'success' : 'error'}>{state.message}</Alert> : null}

      <SubmitButton pendingLabel="Saving…">{course ? 'Save changes' : 'Create course'}</SubmitButton>
    </form>
  );
}
