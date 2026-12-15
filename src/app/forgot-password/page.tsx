import type { Metadata } from 'next';
import Link from 'next/link';
import { ForgotPasswordForm } from './forgot-password-form';

export const metadata: Metadata = {
  title: 'Forgot Password',
};

export default function ForgotPasswordPage() {
  return (
    <div className="flex min-h-[80vh] items-center justify-center py-12">
      <div className="w-full max-w-md p-8 glass-card-light dark:bg-slate-900/50 rounded-2xl shadow-xl shadow-brand-500/5">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
            Reset your password
          </h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            Enter your email address and we will send you a link to reset your password.
          </p>
        </div>

        <ForgotPasswordForm />

        <div className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
          Remember your password?{' '}
          <Link href="/login" className="font-semibold text-brand-600 hover:text-brand-500 dark:text-brand-400 dark:hover:text-brand-300 transition-colors">
            Log in
          </Link>
        </div>
      </div>
    </div>
  );
}
