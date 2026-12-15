'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { ROLES, type Role } from '@shared/roles';

/**
 * The sub-navigation of the staff area. "Blog" only appears for the roles that may
 * write posts - Instructors manage courses only.
 */
export function ManageNav({ role, showBlog }: { role: Role | null; showBlog: boolean }) {
  const pathname = usePathname();

  const links = [
    { href: '/manage', label: role === ROLES.INSTRUCTOR ? 'My courses' : 'Courses' },
    ...(showBlog ? [{ href: '/manage/blog', label: 'Blog' }] : []),
  ];

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <nav className="mb-8 flex gap-1 border-b border-slate-200 dark:border-slate-800 pb-px" aria-label="Staff area">
      {links.map((link) => (
        <Link
          key={link.href}
          href={link.href}
          aria-current={isActive(link.href) ? 'page' : undefined}
          className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
            isActive(link.href)
              ? 'border-brand-500 text-brand-700 dark:text-brand-400 bg-brand-50/50 dark:bg-brand-950/20 rounded-t-lg'
              : 'border-transparent text-slate-500 dark:text-slate-400 hover:border-slate-300 dark:hover:border-slate-600 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-t-lg'
          }`}
        >
          {link.label}
        </Link>
      ))}
    </nav>
  );
}
