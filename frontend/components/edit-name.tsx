'use client';

import { useActionState, useState } from 'react';

import { updateUserNameAction } from '@frontend/actions/admin';
import type { ActionState } from '@frontend/lib/types';
import { Alert, Button } from './ui';
import { SubmitButton } from './submit-button';

type Props = { userId: number; currentName: string };

/** The "Edit" button in the admin panel's user list: opens a small form to change the name. */
export function EditName({ userId, currentName }: Props) {
  const [open, setOpen] = useState(false);

  // A form of its own, so that closing it also forgets its text and its error.
  if (open) return <NameForm userId={userId} currentName={currentName} onClose={() => setOpen(false)} />;

  return (
    <Button type="button" size="sm" variant="secondary" aria-label={`Edit the name of ${currentName}`} onClick={() => setOpen(true)}>
      Edit
    </Button>
  );
}

function NameForm({ userId, currentName, onClose }: Props & { onClose: () => void }) {
  const [state, formAction] = useActionState(async (previous: ActionState, formData: FormData) => {
    const result = await updateUserNameAction(previous, formData);
    if (result?.ok) onClose();
    return result;
  }, null);

  return (
    <form action={formAction} className="flex basis-full flex-wrap items-center gap-2">
      <input type="hidden" name="userId" value={userId} />

      <label className="sr-only" htmlFor={`name-${userId}`}>
        Name
      </label>
      <input
        id={`name-${userId}`}
        name="fullName"
        defaultValue={currentName}
        className="field w-44 py-1.5 text-xs"
        maxLength={100}
        required
        autoFocus
      />

      <SubmitButton size="sm" pendingLabel="Saving…">
        Save
      </SubmitButton>
      <Button type="button" size="sm" variant="ghost" onClick={onClose}>
        Cancel
      </Button>

      {state && !state.ok ? <Alert tone="error">{state.message}</Alert> : null}
    </form>
  );
}
