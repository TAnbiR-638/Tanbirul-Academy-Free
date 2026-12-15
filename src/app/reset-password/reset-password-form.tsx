'use client';

import { useActionState, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { resetPasswordAction } from '@frontend/actions/auth';
import { Alert, Field } from '@frontend/components/ui';
import { SubmitButton } from '@frontend/components/submit-button';

export function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const code = searchParams.get('code') ?? '';
  const [state, formAction] = useActionState(resetPasswordAction, null);
  const [showPassword, setShowPassword] = useState(false);

  if (!code) {
    return (
      <Alert tone="error">
        Invalid or missing reset token. Please request a new password reset link.
      </Alert>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="code" value={code} />

      <Field label="New password" htmlFor="password" hint="Must be at least 8 characters">
        <div className="relative">
          <input
            id="password"
            name="password"
            type={showPassword ? 'text' : 'password'}
            className="field pr-10"
            autoComplete="new-password"
            required
            minLength={8}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300 focus:outline-none"
            aria-label={showPassword ? 'Hide password' : 'Show password'}
          >
            {showPassword ? (
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                <line x1="1" y1="1" x2="23" y2="23"></line>
              </svg>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                <circle cx="12" cy="12" r="3"></circle>
              </svg>
            )}
          </button>
        </div>
      </Field>

      <Field label="Confirm new password" htmlFor="passwordConfirmation">
        <input
          id="passwordConfirmation"
          name="passwordConfirmation"
          type={showPassword ? 'text' : 'password'}
          className="field"
          autoComplete="new-password"
          required
          minLength={8}
        />
      </Field>

      {state && !state.ok ? <Alert tone="error">{state.message}</Alert> : null}

      <SubmitButton className="w-full" pendingLabel="Updating password…">
        Reset password
      </SubmitButton>
    </form>
  );
}
