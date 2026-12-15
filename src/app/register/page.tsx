import type { Metadata } from 'next';
import Link from 'next/link';

import { RegisterForm } from '@frontend/components/register-form';

export const metadata: Metadata = { title: 'Sign up' };

export default function RegisterPage() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center py-10">
      <div className="w-full max-w-md">
        {/* Brand mark */}
        <div className="mb-8 text-center">
          <div
            className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl text-lg font-bold text-white shadow-brand"
            style={{
              background: 'linear-gradient(135deg, #14b8a6 0%, #0d9488 100%)',
            }}
          >
            TA
          </div>
          <h1
            className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white"
            style={{ fontFamily: 'Space Grotesk, sans-serif' }}
          >
            Create your account
          </h1>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            Enroll in courses, track your progress and take quizzes.
          </p>
        </div>

        {/* Card */}
        <div
          className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/80 p-8 shadow-sm"
        >
          <RegisterForm />
        </div>

        <p className="mt-5 text-center text-sm text-slate-500 dark:text-slate-400">
          Already registered?{' '}
          <Link
            href="/login"
            className="font-semibold text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300 transition-colors"
          >
            Log in →
          </Link>
        </p>
      </div>
    </div>
  );
}
