import type { Metadata } from 'next';

import { listUsers } from '@frontend/lib/data';
import { requireRole } from '@frontend/lib/session';
import { ROLES } from '@shared/roles';
import { formatDate } from '@frontend/lib/format';
import { deleteUserAction } from '@frontend/actions/admin';
import { ActionForm } from '@frontend/components/action-form';
import { EditName } from '@frontend/components/edit-name';
import { RoleSelect } from '@frontend/components/role-select';
import { CreateUserForm } from '@frontend/components/create-user-form';
import { Badge, Button, EmptyState, PageHeader } from '@frontend/components/ui';

export const metadata: Metadata = { title: 'Users & roles' };

/**
 * Every account, with its role. Role assignment is the one thing only an Admin can do.
 */
export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const me = await requireRole([ROLES.ADMIN]);
  const users = await listUsers(q);

  return (
    <div>

      <PageHeader
        title="Users & Roles"
        description="Add teachers and students, promote a Content Manager, change anyone's name or role, or remove an account."
      />

      <div className="mb-6">
        <CreateUserForm />
      </div>

      {/* Search */}
      <form className="mb-8 flex flex-wrap items-center gap-3" role="search">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400 dark:text-slate-500 text-sm">👤</span>
          <input
            type="search"
            name="q"
            defaultValue={q ?? ''}
            placeholder="Search by name, username or email…"
            aria-label="Search users"
            className="field pl-9"
          />
        </div>
        <Button type="submit" variant="secondary">
          Search
        </Button>
        {q ? (
          <a href="/admin/users" className="text-sm text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors">
            Clear ✕
          </a>
        ) : null}
      </form>

      {users.length === 0 ? (
        <EmptyState
          title={q ? `No users match "${q}"` : 'No users yet'}
          description={q ? 'Try a different search term.' : undefined}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[48rem] text-left text-sm">
              <thead
                className="text-xs font-semibold tracking-wider uppercase bg-gradient-to-br from-brand-50 to-brand-100 dark:from-slate-900/80 dark:to-brand-950/30 text-brand-700 dark:text-brand-400"
              >
                <tr>
                  <th className="px-5 py-3.5 font-semibold">User</th>
                  <th className="px-5 py-3.5 font-semibold">Joined</th>
                  <th className="px-5 py-3.5 font-semibold">Role</th>
                  <th className="px-5 py-3.5 font-semibold">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {users.map((user) => {
                  const isMe = user.id === me?.id;

                  return (
                    <tr key={user.id} className="transition-colors hover:bg-brand-50/30 dark:hover:bg-slate-800/50">
                      <td className="px-5 py-4">
                        <p className="flex flex-wrap items-center gap-2 font-semibold text-slate-900 dark:text-white">
                          {user.fullName || user.username}
                          {isMe ? <Badge tone="brand">You</Badge> : null}
                        </p>
                        <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5">{user.email}</p>
                      </td>

                      <td className="px-5 py-4 text-slate-500 dark:text-slate-400">{formatDate(user.createdAt)}</td>

                      <td className="px-5 py-4">
                        <div className="flex flex-wrap items-center gap-2">
                          <RoleSelect
                            userId={user.id}
                            currentRole={user.role}
                            disabled={isMe}
                            disabledHint="You cannot change your own role"
                          />
                          <EditName userId={user.id} currentName={user.fullName || user.username} />
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex justify-end">
                          {isMe ? (
                            <span className="text-xs text-slate-400 dark:text-slate-500">—</span>
                          ) : (
                            <ActionForm
                              action={deleteUserAction}
                              fields={{ userId: String(user.id) }}
                              submitLabel="Delete"
                              pendingLabel="Deleting…"
                              variant="danger"
                              confirm={`Delete ${user.email}? Their enrollments, progress and quiz attempts are removed, and anything they authored is reassigned to you.`}
                            />
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800 px-5 py-3">
            <p className="text-xs text-slate-400 dark:text-slate-500">{users.length} user{users.length !== 1 ? 's' : ''} shown</p>
          </div>
        </div>
      )}
    </div>
  );
}
