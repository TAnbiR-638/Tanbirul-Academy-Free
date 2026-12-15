import 'server-only';
import { cache } from 'react';
import { revalidatePath } from 'next/cache';
import { cookies, headers } from 'next/headers';

import { handleApi, visitorIp } from '@backend/router';

/**
 * The single place the pages and actions reach the API.
 *
 * It calls the API code directly, in the same process: no second server to run and
 * no network hop. Every request still passes the same role and ownership checks as
 * a call to /api. The JWT lives in an httpOnly cookie and is attached here, so it is
 * never handed to client code.
 */

export const AUTH_COOKIE = 'ta_token';

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

type Options = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  /** Send the signed-in user's JWT. Off for public endpoints. */
  auth?: boolean;
};

export const getToken = async () => (await cookies()).get(AUTH_COOKIE)?.value ?? null;

const call = async (method: string, path: string, auth: boolean, body?: unknown): Promise<unknown> => {
  const reply = await handleApi({
    method,
    path,
    body,
    token: auth ? await getToken() : null,
    ip: visitorIp(await headers()),
  });
  // Exactly what an HTTP client would get: dates become strings.
  const payload = JSON.parse(JSON.stringify(reply.body));
  if (reply.status >= 400) throw new ApiError(payload.error.message, reply.status);
  return payload;
};

/** Reads run once per page render, however many components ask for the same thing. */
const read = cache((path: string, auth: boolean) => call('GET', path, auth));

export async function apiFetch<T>(path: string, { method = 'GET', body, auth = true }: Options = {}): Promise<T> {
  return (await (method === 'GET' ? read(path, auth) : call(method, path, auth, body))) as T;
}

/**
 * For data a page can live without: a 401/403/404 becomes `null` instead of an
 * exception, so an optional panel can be skipped rather than crashing the page.
 */
export async function apiFetchOptional<T>(path: string, options: Options = {}): Promise<T | null> {
  try {
    return await apiFetch<T>(path, options);
  } catch (error) {
    if (error instanceof ApiError && [401, 403, 404].includes(error.status)) return null;
    throw error;
  }
}

/** After a change: the browser drops every page it kept, so no list shows old data. */
export const refreshPages = () => revalidatePath('/', 'layout');
