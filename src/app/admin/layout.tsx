import type { ReactNode } from 'react';

import { requireRole } from '@/lib/session';
import { ROLES } from '@/lib/roles';
import { AdminNav } from '@/components/admin-nav';

/**
 * The admin panel. Admin only - and every API route it uses is admin-only
 * in src/server/router.ts as well, so the gate here is convenience, not security.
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
