'use client';

import { useActionState } from 'react';

import { enrollAction } from '@frontend/actions/enrollment';
import { Alert } from './ui';
import { SubmitButton } from './submit-button';

/** Student-only. The API rejects the call for any other role. */
export function EnrollButton({ courseId, slug }: { courseId: string; slug: string }) {
  const [state, formAction] = useActionState(enrollAction, null);

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="courseId" value={courseId} />
      <input type="hidden" name="slug" value={slug} />

      <SubmitButton pendingLabel="Enrolling…">Enroll in this course</SubmitButton>

      {state && !state.ok ? <Alert tone="error">{state.message}</Alert> : null}
    </form>
  );
}
