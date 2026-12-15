import { createHash } from 'node:crypto';
import { cache } from 'react';
import { jwtVerify, SignJWT } from 'jose';

import type { Role } from '@backend/generated/prisma/client';
import { ROLES } from '@shared/roles';
import { db, type Account } from './db';
import { HttpError } from './http';

const key = () => {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) throw new Error('JWT_SECRET must be set to at least 32 characters.');
  return new TextEncoder().encode(secret);
};

export const issueToken = (user: { id: number }) =>
  new SignJWT().setProtectedHeader({ alg: 'HS256' }).setSubject(String(user.id)).setIssuedAt().setExpirationTime('7d').sign(key());

/**
 * The user behind a token, read fresh from the database: a changed role counts on
 * the next request and a deleted account stops at once. `cache` makes it one query
 * per page render, however many reads the page does.
 */
export const userFromToken = cache(async (token: string): Promise<Account> => {
  const secret = key();
  const payload = await jwtVerify(token, secret, { algorithms: ['HS256'] }).then((r) => r.payload, () => null);
  const user = payload && (await db().user.findUnique({ where: { id: Number(payload.sub) } }));
  if (!user) throw new HttpError(401, 'Please sign in to continue');
  return user;
});

/** Admin and Content Manager act on every course; an Instructor on their own. */
export const hasPlatformReach = (user: { role: Role }) =>
  user.role === ROLES.ADMIN || user.role === ROLES.CONTENT_MANAGER;

export const canManageCourse = (user: Account, course: { ownerId: number }) =>
  hasPlatformReach(user) || (user.role === ROLES.INSTRUCTOR && course.ownerId === user.id);

/** Admin controls every post, a Content Manager the posts they wrote. */
export const canManagePost = (user: Account, post: { authorId: number }) =>
  user.role === ROLES.ADMIN || (user.role === ROLES.CONTENT_MANAGER && post.authorId === user.id);

const MAX_ATTEMPTS = 10;

/** Allows 10 tries a minute per action and visitor (`who`), then answers 429. */
export const limitAttempts = async (action: string, who: string) => {
  const id = createHash('sha256').update(`${action}|${who}`).digest('hex');
  // One statement, so simultaneous tries cannot slip past the count.
  const [row] = await db().$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("key", "count", "resetAt") VALUES (${id}, 1, now() + interval '1 minute')
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."resetAt" < now() THEN 1 ELSE "RateLimit"."count" + 1 END,
      "resetAt" = CASE WHEN "RateLimit"."resetAt" < now() THEN now() + interval '1 minute' ELSE "RateLimit"."resetAt" END
    RETURNING "count"`;
  if (row.count > MAX_ATTEMPTS) throw new HttpError(429, 'Too many attempts. Please wait a minute and try again.');

  // Now and then, clear out counters nobody needs any more.
  if (Math.random() < 0.02) await db().$executeRaw`DELETE FROM "RateLimit" WHERE "resetAt" < now()`;
};
