'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import { ApiError, AUTH_COOKIE, apiFetch } from '@frontend/lib/api';
import { SESSION_COOKIE_OPTIONS } from '@frontend/lib/session';
import type { ActionState, SessionUser } from '@frontend/lib/types';

type AuthResponse = { jwt: string; user: SessionUser };

const asString = (value: FormDataEntryValue | null) => (typeof value === 'string' ? value.trim() : '');

const storeToken = async (jwt: string) => {
  (await cookies()).set(AUTH_COOKIE, jwt, SESSION_COOKIE_OPTIONS);
};

/**
 * Where to land after signing in. Only in-app paths are accepted, so a crafted
 * `?next=https://evil.example` cannot turn the login form into an open redirect.
 * `/dashboard` then forwards each role to its own home.
 */
const safeNext = (value: FormDataEntryValue | null): string => {
  const next = asString(value);
  // Browsers read "/\host" like "//host" and drop control characters, so both are refused.
  return /^\/(?![/\\])[^\x00-\x1f]*$/.test(next) ? next : '/dashboard';
};

/**
 * Login and sign-up both end with the JWT in an httpOnly cookie. The token is
 * therefore invisible to client JavaScript - no localStorage, no XSS token theft.
 */
export async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const identifier = asString(formData.get('identifier'));
  const password = asString(formData.get('password'));

  if (!identifier || !password) {
    return { ok: false, message: 'Enter your email and password' };
  }

  try {
    const auth = await apiFetch<AuthResponse>('/auth/local', {
      method: 'POST',
      auth: false,
      body: { identifier, password },
    });

    await storeToken(auth.jwt);
  } catch (error) {
    const message =
      error instanceof ApiError && error.status === 400
        ? 'Those credentials do not match an account'
        : error instanceof ApiError && error.status === 429
          ? 'Too many sign-in attempts. Please wait a minute and try again.'
          : 'Could not sign you in. Please try again.';
    return { ok: false, message };
  }

  // redirect() throws by design, so it has to sit outside the try block.
  redirect(safeNext(formData.get('next')));
}

export async function registerAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const fullName = asString(formData.get('fullName'));
  const email = asString(formData.get('email'));
  const password = asString(formData.get('password'));

  if (!fullName || !email || !password) {
    return { ok: false, message: 'Name, email and password are all required' };
  }
  if (password.length < 8) {
    return { ok: false, message: 'Password must be at least 8 characters' };
  }

  try {
    const auth = await apiFetch<AuthResponse>('/account/register', {
      method: 'POST',
      auth: false,
      body: { fullName, email, password },
    });

    await storeToken(auth.jwt);
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Could not create your account';
    return { ok: false, message };
  }

  redirect('/dashboard');
}

export async function logoutAction() {
  (await cookies()).delete(AUTH_COOKIE);
  redirect('/');
}

export async function forgotPasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const email = asString(formData.get('email'));

  if (!email) {
    return { ok: false, message: 'Please provide your email address' };
  }

  try {
    await apiFetch('/auth/forgot-password', {
      method: 'POST',
      auth: false,
      body: { email },
    });
    // Always return ok to prevent user enumeration
    return { ok: true, message: 'If an account exists, a reset link has been sent to that email.' };
  } catch {
    // The same answer again, so a failure does not reveal whether the account exists.
    return { ok: true, message: 'If an account exists, a reset link has been sent to that email.' };
  }
}

export async function resetPasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const code = asString(formData.get('code'));
  const password = asString(formData.get('password'));
  const passwordConfirmation = asString(formData.get('passwordConfirmation'));

  if (!code) return { ok: false, message: 'Missing reset code' };
  if (!password || !passwordConfirmation) return { ok: false, message: 'Please provide both passwords' };
  if (password !== passwordConfirmation) return { ok: false, message: 'Passwords do not match' };
  if (password.length < 8) return { ok: false, message: 'Password must be at least 8 characters' };

  try {
    const auth = await apiFetch<AuthResponse>('/auth/reset-password', {
      method: 'POST',
      auth: false,
      body: { code, password, passwordConfirmation },
    });

    await storeToken(auth.jwt);
  } catch (error) {
    const message = error instanceof ApiError ? error.message : 'Could not reset password. The link might be expired.';
    return { ok: false, message };
  }

  redirect('/dashboard');
}
