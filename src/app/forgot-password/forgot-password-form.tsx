'use client';

import { useActionState } from 'react';
import { forgotPasswordAction } from '@frontend/actions/auth';
import { Alert, Field } from '@frontend/components/ui';
import { SubmitButton } from '@frontend/components/submit-button';

export function ForgotPasswordForm() {
  const [state, formAction] = useActionState(forgotPasswordAction, null);

  if (state?.ok) {
    return (
      <Alert tone="success" className="text-center">
        {state.message}
      </Alert>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <Field label="Email address" htmlFor="email">
        <input
          id="email"
          name="email"
          type="email"
          className="field"
          autoComplete="email"
          placeholder="you@example.com"
          required
        />
      </Field>

      {state && !state.ok ? <Alert tone="error">{state.message}</Alert> : null}

      <SubmitButton className="w-full" pendingLabel="Sending link…">
        Send reset link
      </SubmitButton>
    </form>
  );
}
