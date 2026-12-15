import type { ReactNode } from 'react';

import { requireRole } from '@frontend/lib/session';
import { ROLES } from '@shared/roles';
import { AdminNav } from '@frontend/components/admin-nav';

/**
 * The admin panel. Admin only - and every API route it uses is admin-only
 * in backend/router.ts as well, so the gate here is convenience, not security.
 */
export default async function AdminLayout({ children }: { children: ReactNode }) {
  await requireRole([ROLES.ADMIN]);

  return (
    <div>
      <AdminNav />
      {children}
    </div>
  );
}
