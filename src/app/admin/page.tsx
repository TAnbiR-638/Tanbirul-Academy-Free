import type { Metadata } from 'next';

import { getAdminStats } from '@frontend/lib/data';
import { requireRole } from '@frontend/lib/session';
import { ROLES } from '@shared/roles';
import { LinkButton, PageHeader, SectionTitle, StatCard } from '@frontend/components/ui';

export const metadata: Metadata = { title: 'Admin panel' };

/**
 * Platform statistics. Every number is counted from the
 * rows themselves (backend/handlers/admin.ts), so the dashboard cannot drift from the database.
 */
export default async function AdminOverviewPage() {
  await requireRole([ROLES.ADMIN]);
  const stats = await getAdminStats();

  return (
    <div>

      <PageHeader
        title="Admin Panel"
        description="Real-time platform health — every number comes straight from the database."
        actions={<LinkButton href="/admin/users">Manage users</LinkButton>}
      />

      {/* Stat cards */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total users" value={stats.totalUsers} hint="Across all four roles" />
        <StatCard label="Courses" value={stats.courses} hint={`${stats.lessons} lessons in total`} />
        <StatCard label="Enrollments" value={stats.enrollments} hint="Student ↔ course links" />
        <StatCard
          label="Quiz attempts"
          value={stats.quizAttempts}
          hint={`${stats.quizzes} quizzes published`}
        />
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        {/* Users by role */}
        <div>
          <SectionTitle hint="Change anyone's role from the users page.">Users by role</SectionTitle>

          <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
            {stats.usersByRole.map((entry, i) => (
              <div
                key={entry.role}
                className={`flex items-center justify-between px-5 py-4 ${
                  i !== stats.usersByRole.length - 1 ? 'border-b border-slate-100 dark:border-slate-800' : ''
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className="h-2 w-2 rounded-full bg-brand-400"
                  />
                  <span className="text-sm text-slate-700 dark:text-slate-300">{entry.label}</span>
                </div>
                <span
                  className="text-sm font-bold text-brand-700 dark:text-brand-400"
                  style={{ fontFamily: 'Space Grotesk, sans-serif' }}
                >
                  {entry.count}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Blog stats */}
        <div>
          <SectionTitle hint="Drafts are invisible to the public until published.">Blog posts</SectionTitle>

          <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
            {[
              { label: 'Published', value: stats.blogPosts.published, color: '#10b981', darkColor: '#34d399' },
              { label: 'Drafts', value: stats.blogPosts.draft, color: '#f59e0b', darkColor: '#fbbf24' },
            ].map((item, i) => (
              <div
                key={item.label}
                className={`flex items-center justify-between px-5 py-4 ${i === 0 ? 'border-b border-slate-100 dark:border-slate-800' : ''}`}
              >
                <div className="flex items-center gap-3">
                  <div className="h-2 w-2 rounded-full" style={{ background: item.color }} />
                  <span className="text-sm text-slate-700 dark:text-slate-300">{item.label}</span>
                </div>
                <span
                  className="text-sm font-bold"
                  style={{ color: item.color, fontFamily: 'Space Grotesk, sans-serif' }}
                >
                  {item.value}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <LinkButton href="/manage/blog" variant="secondary" size="sm">
              Open blog editor
            </LinkButton>
            <LinkButton href="/manage" variant="secondary" size="sm">
              Open all courses
            </LinkButton>
          </div>
        </div>
      </div>
    </div>
  );
}
