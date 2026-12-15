import Link from 'next/link';

import { logoutAction } from '@frontend/actions/auth';
import { getSession } from '@frontend/lib/session';
import { ROLE_LABELS, ROLES, canManageBlog, isAdmin, isStaff, isStudent } from '@shared/roles';
import type { Role } from '@shared/roles';
import { ThemeToggle } from './theme-toggle';
import { SubmitButton } from './submit-button';

type NavLink = { href: string; label: string };

function navLinksFor(role: Role | null): NavLink[] {
  const links: NavLink[] = [
    { href: '/courses', label: 'Courses' },
    { href: '/blog', label: 'Blog' },
  ];

  if (isStudent(role)) {
    links.push({ href: '/my-courses', label: 'My Courses' }, { href: '/my-results', label: 'Results' });
  }
  if (isStaff(role)) {
    links.push({ href: '/manage', label: role === ROLES.INSTRUCTOR ? 'My Teaching' : 'Manage' });
  }
  if (canManageBlog(role)) {
    links.push({ href: '/manage/blog', label: 'Blog Editor' });
  }
  if (isAdmin(role)) {
    links.push({ href: '/admin', label: 'Admin' });
  }

  return links;
}

export async function SiteHeader() {
  const user = await getSession();
  const links = navLinksFor(user?.role ?? null);

  return (
    <header className="sticky top-0 z-50 transition-colors duration-300 bg-white/90 dark:bg-slate-950/90 backdrop-blur-[20px] border-b border-slate-200 dark:border-brand-500/20">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-3 px-5 py-3.5">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <span
            className="grid h-9 w-9 place-items-center rounded-xl text-sm font-bold text-white shadow-brand"
            style={{
              background: 'linear-gradient(135deg, #14b8a6 0%, #0d9488 100%)',
            }}
          >
            TA
          </span>
          <span
            className="text-base font-semibold text-slate-900 dark:text-teal-50"
            style={{ fontFamily: 'Space Grotesk, sans-serif' }}
          >
            Tanbirul <span className="text-brand-600 dark:text-brand-400">Academy</span>
          </span>
        </Link>

        {/* Nav links */}
        <nav aria-label="Main" className="flex flex-1 flex-wrap items-center gap-0.5 text-sm">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="nav-dark-link rounded-lg px-3 py-2 font-medium transition-all duration-200 text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Auth area */}
        <div className="flex items-center gap-3">
          <ThemeToggle />
          
          {user ? (
            <>
              <div className="hidden text-right sm:block">
                <p className="text-sm font-medium text-slate-900 dark:text-teal-50">
                  {user.fullName || user.username}
                </p>
                <p className="text-xs text-brand-600 dark:text-brand-300">
                  {user.role ? ROLE_LABELS[user.role] : 'No role assigned'}
                </p>
              </div>
              <form action={logoutAction}>
                <SubmitButton variant="secondary" size="sm" pendingLabel="Signing out…">
                  Sign out
                </SubmitButton>
              </form>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className="rounded-lg px-4 py-2 text-sm font-medium transition-all duration-200 border border-brand-500/35 text-brand-700 dark:text-brand-400 hover:bg-brand-500/10"
              >
                Log in
              </Link>
              <Link
                href="/register"
                className="rounded-lg px-4 py-2 text-sm font-semibold transition-all duration-200 shadow-brand text-white hover:opacity-90"
                style={{
                  background: 'linear-gradient(135deg, #14b8a6, #0d9488)',
                }}
              >
                Get Started
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

