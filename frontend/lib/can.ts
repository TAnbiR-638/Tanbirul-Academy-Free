import { ROLES } from '@shared/roles';
import type { CourseSummary, SessionUser } from './types';

/**
 * UI-side mirrors of the ownership rules in backend/auth.ts.
 *
 * They decide which buttons to render. They are not the access control: the
 * matching API route re-checks role and ownership on every request, so hiding
 * a button and blocking an action are two separate, independent things.
 */
export const canManageCourse = (
  user: SessionUser | null,
  course: Pick<CourseSummary, 'owner'>
): boolean => {
  if (!user?.role) return false;
  if (user.role === ROLES.ADMIN || user.role === ROLES.CONTENT_MANAGER) return true;
  return user.role === ROLES.INSTRUCTOR && course.owner?.id === user.id;
};
