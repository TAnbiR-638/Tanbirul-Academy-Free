import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';

/**
 * Small presentational building blocks. They keep the pages short and make the
 * whole app look consistent without adding a UI dependency.
 */

const BUTTON_BASE =
  'inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium transition-all duration-200 ' +
  'disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-brand-500/50';

const BUTTON_VARIANTS = {
  primary: 'text-white shadow-brand hover:opacity-90 bg-gradient-to-br from-brand-400 to-brand-600 border border-transparent',
  secondary: 'border border-brand-200 bg-white text-brand-700 shadow-sm hover:bg-brand-50 hover:border-brand-300 dark:bg-slate-900 dark:border-brand-800 dark:text-brand-300 dark:hover:bg-brand-950',
  danger: 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 dark:bg-red-950 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-900/50',
  ghost: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100',
} as const;

const BUTTON_SIZES = {
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-4 py-2',
} as const;

export type ButtonVariant = keyof typeof BUTTON_VARIANTS;
export type ButtonSize = keyof typeof BUTTON_SIZES;

export const buttonClass = (variant: ButtonVariant = 'primary', size: ButtonSize = 'md') =>
  `${BUTTON_BASE} ${BUTTON_VARIANTS[variant]} ${BUTTON_SIZES[size]}`;

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}: ComponentProps<'button'> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return (
    <button
      {...props}
      className={`${buttonClass(variant, size)} ${className}`}
    />
  );
}

export function LinkButton({
  variant = 'primary',
  size = 'md',
  className = '',
  ...props
}: ComponentProps<typeof Link> & { variant?: ButtonVariant; size?: ButtonSize }) {
  return (
    <Link
      {...props}
      className={`${buttonClass(variant, size)} ${className}`}
    />
  );
}

export function Card({ className = '', style, children }: { className?: string; style?: React.CSSProperties; children: ReactNode }) {
  return (
    <div className={`rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 shadow-sm transition-shadow hover:shadow-md ${className}`} style={style}>
      {children}
    </div>
  );
}


export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1
          className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl"
          style={{ fontFamily: 'Space Grotesk, sans-serif' }}
        >
          {title}
        </h1>
        {description ? <p className="mt-2 max-w-2xl text-sm text-slate-500 dark:text-slate-400">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </header>
  );
}

const BADGE_TONES = {
  neutral: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  brand: 'bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300',
  success: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400',
  warning: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400',
  danger: 'bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-400',
} as const;

export function Badge({
  tone = 'neutral',
  children,
}: {
  tone?: keyof typeof BADGE_TONES;
  children: ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${BADGE_TONES[tone]}`}
    >
      {children}
    </span>
  );
}

/** Feedback after a Server Action, or a plain inline notice. */
export function Alert({ tone, className = '', children }: { tone: 'success' | 'error' | 'info'; className?: string; children: ReactNode }) {
  const tones = {
    success: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-400',
    error: 'border-red-200 bg-red-50 text-red-800 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-400',
    info: 'border-brand-200 bg-brand-50 text-brand-800 dark:border-brand-900/50 dark:bg-brand-950/30 dark:text-brand-400',
  } as const;

  return (
    <p role="status" className={`rounded-lg border px-3 py-2 text-sm ${tones[tone]} ${className}`}>
      {children}
    </p>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-brand-200 bg-brand-50/30 dark:border-brand-900/50 dark:bg-brand-950/10 px-6 py-14 text-center">
      <div
        className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-xl text-xl bg-brand-500/10 text-brand-600 dark:text-brand-400"
      >
        ◇
      </div>
      <p className="font-semibold text-slate-800 dark:text-slate-200" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>{title}</p>
      {description ? <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">{description}</p> : null}
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}

/** A labelled form control. `children` is the input, so it works for any type. */
export function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label className="field-label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint ? <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{hint}</p> : null}
    </div>
  );
}

export function SectionTitle({ children, hint }: { children: ReactNode; hint?: string }) {
  return (
    <div className="mb-4">
      <h2
        className="text-lg font-bold text-slate-900 dark:text-white"
        style={{ fontFamily: 'Space Grotesk, sans-serif' }}
      >
        {children}
      </h2>
      {hint ? <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{hint}</p> : null}
    </div>
  );
}

export function StatCard({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div
      className="rounded-2xl border border-brand-100 dark:border-brand-900/50 bg-gradient-to-br from-white to-brand-50 dark:from-slate-900 dark:to-brand-950/20 p-5 shadow-sm transition-shadow hover:shadow-md"
    >
      <p className="text-xs font-semibold tracking-widest text-slate-400 dark:text-slate-500 uppercase">{label}</p>
      <p
        className="mt-2 text-3xl font-bold text-brand-700 dark:text-brand-400"
        style={{ fontFamily: 'Space Grotesk, sans-serif' }}
      >
        {value}
      </p>
      {hint ? <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">{hint}</p> : null}
    </div>
  );
}
