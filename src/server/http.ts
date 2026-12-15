import type { Account } from './db';

/** An expected failure: becomes a response with this status and message. */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

export const badRequest = (message: string) => new HttpError(400, message);
export const forbidden = (message: string) => new HttpError(403, message);
export const notFound = (message: string) => new HttpError(404, message);

export type Context = {
  params: Record<string, string>;
  query: URLSearchParams;
  body: Record<string, unknown>;
  form: FormData | null;
  ip: string;
  /** The signed-in user. Only public routes run without one, and they do not read it. */
  user: Account;
};

export type Reply = { status?: number; body: unknown };
export type Handler = (ctx: Context) => Promise<Reply>;

export const ok = (data: unknown, status = 200): Reply => ({ status, body: { data } });
