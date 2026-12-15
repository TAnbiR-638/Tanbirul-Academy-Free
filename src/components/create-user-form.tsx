'use client';

import { useActionState, useEffect, useRef, useState } from 'react';

import { createUserAction } from '@/actions/admin';
import { ROLES, ROLE_LABELS, type Role } from '@/lib/roles';
import { Alert, Button, Card, Field } from './ui';
import { SubmitButton } from './submit-button';

const ALL_ROLES = Object.values(ROLES) as Role[];

/**
 * Admin-only: add an account directly - a teacher, a student, a content manager
 * or another admin. Public sign-up only offers Student / Instructor; this form
 * can hand out any role because only an Admin can reach it (and the API
 * route behind it is admin-only too).
 */
export function CreateUserForm() {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState(createUserAction, null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok) formRef.current?.reset();
  }, [state]);

  if (!open) {
    return (
      <Button type="button" onClick={() => setOpen(true)}>
        + Add user
      </Button>
    );
  }

  return (
    <Card className="mb-8 w-full p-6">
      <div className="mb-5 flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Add a user</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Create an account for a teacher, a student or another staff member. Share the password with them —
            they can change it with “Forgot password”.
          </p>
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
          Close
        </Button>
      </div>

      <form ref={formRef} action={formAction} className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" htmlFor="new-fullName">
          <input id="new-fullName" name="fullName" className="field" required maxLength={80} />
        </Field>

        <Field label="Email" htmlFor="new-email">
          <input id="new-email" name="email" type="email" className="field" required />
        </Field>

        <Field label="Temporary password" htmlFor="new-password" hint="At least 8 characters.">
          <input id="new-password" name="password" type="text" className="field" required minLength={8} />
        </Field>

        <Field label="Role" htmlFor="new-role">
          <select id="new-role" name="role" className="field" defaultValue={ROLES.INSTRUCTOR}>
            {ALL_ROLES.map((role) => (
              <option key={role} value={role}>
                {ROLE_LABELS[role]}
              </option>
            ))}
          </select>
        </Field>

        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <SubmitButton pendingLabel="Creating…">Create account</SubmitButton>
          {state ? <Alert tone={state.ok ? 'success' : 'error'}>{state.message}</Alert> : null}
        </div>
      </form>
    </Card>
  );
}
