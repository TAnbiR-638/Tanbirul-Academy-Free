'use client';

import { useActionState } from 'react';
import type { ReactNode } from 'react';

import type { ActionState } from '@frontend/lib/types';
import { Alert, type ButtonSize, type ButtonVariant } from './ui';
import { SubmitButton } from './submit-button';

type ServerAction = (previous: ActionState, formData: FormData) => Promise<ActionState>;

/**
 * A tiny form wrapper for one-click Server Actions - delete, publish, change a
 * role. `fields` become hidden inputs, `children` can add real inputs, and the
 * action's message is shown inline so the user always gets feedback.
 */
export function ActionForm({
  action,
  fields = {},
  submitLabel,
  pendingLabel,
  variant = 'secondary',
  size = 'sm',
  confirm,
  showSuccess = false,
  className = 'flex flex-wrap items-center gap-2',
  children,
}: {
  action: ServerAction;
  fields?: Record<string, string>;
  submitLabel: string;
  pendingLabel?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  confirm?: string;
  showSuccess?: boolean;
  className?: string;
  children?: ReactNode;
}) {
  const [state, formAction] = useActionState(action, null);

  return (
    <form action={formAction} className={className}>
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}

      {children}

      <SubmitButton variant={variant} size={size} pendingLabel={pendingLabel} confirm={confirm}>
        {submitLabel}
      </SubmitButton>

      {state && !state.ok ? <Alert tone="error">{state.message}</Alert> : null}
      {state?.ok && showSuccess ? <Alert tone="success">{state.message}</Alert> : null}
    </form>
  );
}
