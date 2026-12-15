'use client';

import { useActionState } from 'react';

import { updateUserRoleAction } from '@frontend/actions/admin';
import { ROLES, ROLE_LABELS, type Role } from '@shared/roles';
import { Alert } from './ui';
import { SubmitButton } from './submit-button';

const ALL_ROLES = Object.values(ROLES) as Role[];

/**
 * The per-user role picker in the admin panel. Only Admins ever see this page, and
 * the endpoint behind it is admin-only as well - it also refuses to change your own
 * role or to remove the last remaining admin.
 */
export function RoleSelect({
  userId,
  currentRole,
  disabled = false,
  disabledHint,
}: {
  userId: number;
  currentRole: Role | null;
  disabled?: boolean;
  disabledHint?: string;
}) {
  const [state, formAction] = useActionState(updateUserRoleAction, null);

  if (disabled) {
    return (
      <div className="text-sm text-slate-600 dark:text-slate-400">
        {currentRole ? ROLE_LABELS[currentRole] : 'No role'}
        {disabledHint ? <p className="text-xs text-slate-500 dark:text-slate-500">{disabledHint}</p> : null}
      </div>
    );
  }

  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="userId" value={userId} />

      <label className="sr-only" htmlFor={`role-${userId}`}>
        Role
      </label>

      {/* React 19 resets uncontrolled fields when a form action finishes; keying on
          the saved role remounts the select so it shows the new role, not the old one. */}
      <select
        key={currentRole ?? 'none'}
        id={`role-${userId}`}
        name="role"
        defaultValue={currentRole ?? ROLES.STUDENT}
        className="field w-44 py-1.5 text-xs"
      >
        {ALL_ROLES.map((role) => (
          <option key={role} value={role}>
            {ROLE_LABELS[role]}
          </option>
        ))}
      </select>

      <SubmitButton size="sm" variant="secondary" pendingLabel="Saving…">
        Update
      </SubmitButton>

      {state ? <Alert tone={state.ok ? 'success' : 'error'}>{state.message}</Alert> : null}
    </form>
  );
}
