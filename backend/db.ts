import { PrismaPg } from '@prisma/adapter-pg';

import { Prisma, PrismaClient, type User } from '@backend/generated/prisma/client';

/** Never loaded unless a query asks for them by name; only sign-in does. */
const SECRETS = { password: true, resetTokenHash: true, resetExpiresAt: true } as const;

/** A user as the code normally sees one: without the secrets. */
export type Account = Omit<User, keyof typeof SECRETS>;

const connect = () => {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not set. Add the Postgres (Neon) connection string and redeploy.');
  }
  // Few connections per instance: many serverless instances share one database.
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL, max: 5 });
  return new PrismaClient({ adapter, omit: { user: SECRETS } });
};

// Kept on globalThis so that hot reloading does not open a new pool every time.
const store = globalThis as unknown as { prisma?: ReturnType<typeof connect> };

/** The database client, connected on first use so that a build needs no database. */
export const db = () => (store.prisma ??= connect());

/** True when a write was refused because it would duplicate a unique value. */
export const isDuplicate = (error: unknown) =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
