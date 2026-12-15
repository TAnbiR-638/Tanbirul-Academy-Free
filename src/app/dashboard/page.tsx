import { redirect } from 'next/navigation';

import { requireUser } from '@/lib/session';
import { homePathFor } from '@/lib/roles';

/** One address everyone can link to; each role lands on its own home. */
export default async function DashboardPage() {
  const user = await requireUser();
  redirect(homePathFor(user.role));
}
