'use server';

import { ApiError, apiFetch, refreshPages } from '@frontend/lib/api';
import { requireRole } from '@frontend/lib/session';
import { ROLES, type Role } from '@shared/roles';
import type { ActionState } from '@frontend/lib/types';

const asString = (value: FormDataEntryValue | null) => (typeof value === 'string' ? value.trim() : '');

const failure = (error: unknown, fallback: string): ActionState => ({
  ok: false,
  message: error instanceof ApiError ? error.message : fallback,
});

const KNOWN_ROLES = Object.values(ROLES) as Role[];

/**
 * Assigning roles is admin-only. The API refuses to let an admin change
 * their own role, so that guard does not live here.
 */
export async function updateUserRoleAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole([ROLES.ADMIN]);

  const userId = asString(formData.get('userId'));
  const role = asString(formData.get('role')) as Role;

  if (!userId) return { ok: false, message: 'Missing user reference' };
  if (!KNOWN_ROLES.includes(role)) return { ok: false, message: 'Unknown role' };

  try {
    await apiFetch(`/admin-panel/users/${userId}/role`, { method: 'PUT', body: { role } });
  } catch (error) {
    return failure(error, 'Could not change the role');
  }

  refreshPages();
  return { ok: true, message: 'Role updated' };
}

export async function updateUserNameAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole([ROLES.ADMIN]);

  const userId = asString(formData.get('userId'));
  const fullName = asString(formData.get('fullName'));

  if (!userId) return { ok: false, message: 'Missing user reference' };
  if (!fullName) return { ok: false, message: 'A name is required' };

  try {
    await apiFetch(`/admin-panel/users/${userId}`, { method: 'PUT', body: { fullName } });
  } catch (error) {
    return failure(error, 'Could not change the name');
  }

  refreshPages();
  return { ok: true, message: 'Name updated' };
}

export async function deleteUserAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole([ROLES.ADMIN]);

  const userId = asString(formData.get('userId'));
  if (!userId) return { ok: false, message: 'Missing user reference' };

  try {
    await apiFetch(`/admin-panel/users/${userId}`, { method: 'DELETE' });
  } catch (error) {
    return failure(error, 'Could not delete the user');
  }

  refreshPages();
  refreshPages();
  return { ok: true, message: 'User deleted' };
}

/**
 * An Admin adds an account directly (a new teacher, a student, a content
 * manager). Any of the four roles may be assigned here; the API route is
 * admin-only and validates everything again.
 */
export async function createUserAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole([ROLES.ADMIN]);

  const fullName = asString(formData.get('fullName'));
  const email = asString(formData.get('email'));
  const password = asString(formData.get('password'));
  const role = asString(formData.get('role')) as Role;

  if (!fullName || !email || !password) return { ok: false, message: 'Name, email and password are required' };
  if (password.length < 8) return { ok: false, message: 'Password must be at least 8 characters' };
  if (!KNOWN_ROLES.includes(role)) return { ok: false, message: 'Pick a role' };

  try {
    await apiFetch('/admin-panel/users', {
      method: 'POST',
      body: { fullName, email, password, role },
    });
  } catch (error) {
    return failure(error, 'Could not create the account');
  }

  refreshPages();
  return { ok: true, message: `Account created for ${email}` };
}
