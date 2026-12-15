'use client';
import { useFormStatus } from 'react-dom';
import type { ReactNode } from 'react';

import { Button, type ButtonSize, type ButtonVariant } from './ui';

/**
 * A submit button that disables itself while its form is in flight. Sitting
 * inside the <form>, it picks the state up from `useFormStatus`.
 */
export function SubmitButton({
  children,
  pendingLabel,
  variant = 'primary',
  size = 'md',
  className = '',
  formAction,
  name,
  value,
  confirm,
}: {
  children: ReactNode;
  pendingLabel?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  formAction?: (formData: FormData) => void;
  name?: string;
  value?: string;
  confirm?: string;
}) {
  const { pending } = useFormStatus();

  return (
    <Button
      type="submit"
      variant={variant}
      size={size}
      className={className}
      disabled={pending}
      formAction={formAction}
      name={name}
      value={value}
      onClick={confirm ? (event) => {
        if (!window.confirm(confirm)) event.preventDefault();
      } : undefined}
    >
      {pending ? (pendingLabel ?? 'Working…') : children}
    </Button>
  );
}
