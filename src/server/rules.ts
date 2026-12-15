import { badRequest } from './http';

/** Input rules shared by the handlers. Each throws a 400 that names the problem. */

export const trimmed = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

export const text = (value: unknown, label: string, { min = 1, max }: { min?: number; max: number }): string => {
  const result = trimmed(value);
  if (!result) throw badRequest(`${label} is required`);
  if (result.length < min) throw badRequest(`${label} must be at least ${min} characters`);
  if (result.length > max) throw badRequest(`${label} must be at most ${max} characters`);
  return result;
};

export const optionalText = (value: unknown, label: string, max: number): string => {
  const result = trimmed(value);
  if (result.length > max) throw badRequest(`${label} must be at most ${max} characters`);
  return result;
};

/** A web link or null. Other schemes (javascript:, data:) must never reach a page. */
export const webLink = (value: unknown, label: string): string | null => {
  const result = optionalText(value, label, 2000);
  if (!result) return null;
  if (!/^https?:$/.test(URL.canParse(result) ? new URL(result).protocol : '')) {
    throw badRequest(`${label} must start with http:// or https://`);
  }
  return result;
};

/** A record id from a request body: always a string, never a filter object. */
export const recordId = (value: unknown, name: string): string => {
  if (!value || typeof value !== 'string') throw badRequest(`${name} is required`);
  return value;
};

/** A user id Postgres can look up, or null. */
export const userId = (value: unknown): number | null => {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : null;
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const checkPassword = (value: unknown): string => {
  if (typeof value !== 'string' || value.length < 8) throw badRequest('Password must be at least 8 characters');
  // bcrypt ignores everything past 72 bytes, so a longer password is not stronger.
  if (Buffer.byteLength(value) > 72) throw badRequest('That password is too long');
  return value;
};

export const accountInput = (body: Record<string, unknown>) => {
  const fullName = text(body.fullName, 'A name', { max: 100 });
  const email = trimmed(body.email).toLowerCase();
  if (email.length > 254 || !EMAIL.test(email)) throw badRequest('Enter a valid email address');

  // Sign-in accepts a username or an email, so a username shaped like somebody
  // else's email could get in the way of their sign-in.
  const username = optionalText(body.username, 'The username', 100);
  if (username.includes('@')) throw badRequest('That username is not allowed');

  return { fullName, email, username: username || email.split('@')[0], password: checkPassword(body.password) };
};

const clamp = (value: string | null, fallback: number, max: number) =>
  Math.min(max, Math.max(1, Math.floor(Number(value)) || fallback));

/** Whole, in-range paging numbers from whatever the address contained. */
export const paging = (query: URLSearchParams, defaultSize: number) => {
  const page = clamp(query.get('page'), 1, 100000);
  const pageSize = clamp(query.get('pageSize'), defaultSize, 50);
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
};

export const hasNullByte = (value: unknown): boolean => {
  if (typeof value === 'string') return value.includes('\0');
  if (value === null || typeof value !== 'object') return false;
  return Object.entries(value).some(([key, entry]) => key.includes('\0') || hasNullByte(entry));
};
