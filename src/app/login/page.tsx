import type { Metadata } from 'next';
import Link from 'next/link';

import { LoginForm } from '@frontend/components/login-form';
import { Alert } from '@frontend/components/ui';

export const metadata: Metadata = { title: 'Log in' };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; expired?: string }>;
}) {
  const { next, expired } = await searchParams;

  return (
    <div className="flex min-h-[70vh] items-center justify-center">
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
            Welcome back
          </h1>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            Sign in to reach your courses, progress and results.
          </p>
        </div>

        {/* Card */}
        <div
          className="rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/80 p-8 shadow-sm"
        >
          {expired ? (
            <Alert tone="info" className="mb-4">
              Your session has ended. Please sign in again.
            </Alert>
          ) : null}
          <LoginForm next={next} />
        </div>

        <p className="mt-5 text-center text-sm text-slate-500 dark:text-slate-400">
          New here?{' '}
          <Link
            href="/register"
            className="font-semibold text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300 transition-colors"
          >
            Create an account →
          </Link>
        </p>
      </div>
    </div>
  );
}
