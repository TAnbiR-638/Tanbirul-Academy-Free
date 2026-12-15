'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

/**
 * Admin sub-navigation. Courses and Blog point at the shared staff area, where an
 * Admin already sees every course and every post.
 */
const LINKS = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin/users', label: 'Users & roles' },
  { href: '/manage', label: 'All courses' },
  { href: '/manage/blog', label: 'All blog posts' },
];

export function AdminNav() {
  const pathname = usePathname();

  return (
    <nav className="mb-8 flex flex-wrap gap-1 border-b border-slate-200 dark:border-slate-800 pb-px" aria-label="Admin panel">
      {LINKS.map((link) => {
        const active = pathname === link.href;

        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? 'page' : undefined}
            className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
              active
                ? 'border-brand-500 text-brand-700 dark:text-brand-400 bg-brand-50/50 dark:bg-brand-950/20 rounded-t-lg'
                : 'border-transparent text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-t-lg'
            }`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
