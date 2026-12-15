import bcrypt from 'bcryptjs';

import type { Role } from '@backend/generated/prisma/client';
import { db, isDuplicate, type Account } from './db';
import { badRequest } from './http';

export const hashPassword = (password: string) => bcrypt.hash(password, 10);

/**
 * Creates an account. The unique index on the email decides, so a form submitted
 * twice cannot make two accounts. A taken username only gets a number added.
 */
export const createAccount = async (
  { fullName, email, username, password }: { fullName: string; email: string; username: string; password: string },
  role: Role
): Promise<Account> => {
  const hash = await hashPassword(password);
  for (let n = 1; ; n += 1) {
    if (await db().user.findUnique({ where: { email } })) {
      throw badRequest('An account with that email already exists');
    }
    const name = n === 1 ? username : `${username}-${n}`;
    if (await db().user.findUnique({ where: { username: name } })) continue;
    try {
      return await db().user.create({ data: { fullName, email, username: name, password: hash, role } });
    } catch (error) {
      // Someone took the email or the username just now: look again.
      if (!isDuplicate(error)) throw error;
    }
  }
};
