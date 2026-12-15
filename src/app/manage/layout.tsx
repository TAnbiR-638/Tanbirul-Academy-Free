import type { ReactNode } from 'react';

import { requireRole } from '@frontend/lib/session';
import { canManageBlog, STAFF_ROLES } from '@shared/roles';
import { ManageNav } from '@frontend/components/manage-nav';

/**
 * Everything under /manage is for Admin, Content Manager and Instructor. The
 * guard lives here so no page below can forget it, and the API rejects the same
 * requests independently.
 */
export default async function ManageLayout({ children }: { children: ReactNode }) {
  const user = await requireRole(STAFF_ROLES);

  return (
    <div>
      <ManageNav role={user.role} showBlog={canManageBlog(user.role)} />
      {children}
    </div>
  );
}
