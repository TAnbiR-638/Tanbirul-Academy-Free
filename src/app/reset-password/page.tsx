import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ResetPasswordForm } from './reset-password-form';

export const metadata: Metadata = {
  title: 'Reset Password',
};

export default function ResetPasswordPage() {
  return (
    <div className="flex min-h-[80vh] items-center justify-center py-12">
      <div className="w-full max-w-md p-8 glass-card-light dark:bg-slate-900/50 rounded-2xl shadow-xl shadow-brand-500/5">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
            Choose a new password
          </h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Almost there! Enter your new password below.
          </p>
        </div>

        <Suspense fallback={<div className="text-sm text-center text-slate-500">Loading form...</div>}>
          <ResetPasswordForm />
        </Suspense>
      </div>
    </div>
  );
}
