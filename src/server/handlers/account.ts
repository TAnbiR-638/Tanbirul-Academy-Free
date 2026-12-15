import { createHash, randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { after } from 'next/server';

import { ROLE_LABELS, SIGNUP_ROLES, type Role } from '@/lib/roles';
import { createAccount, hashPassword } from '../accounts';
import { issueToken, limitAttempts } from '../auth';
import { db, type Account } from '../db';
import { account } from '../dto';
import { badRequest, ok, type Handler, type Reply } from '../http';
import { sendResetEmail } from '../mail';
import { accountInput, checkPassword, trimmed } from '../rules';

const RESET_LIFETIME_MS = 60 * 60 * 1000;

// The hash of a random password nobody knows. Checked when an account does not
// exist, so that answer takes as long as a wrong password.
const NO_ACCOUNT_HASH = '$2b$10$41lIxq5T0LDGbaZCjtieZO4/Gqou8jW4lvqU8FXmtOwkHsNxWa2V2';

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

const signedIn = async (user: Account, status = 200): Promise<Reply> => ({
  status,
  body: { jwt: await issueToken(user), user: account(user) },
});

export const register: Handler = async ({ body }) => {
  const input = accountInput(body);
  // Only an admin can grant admin / content_manager, from the admin panel.
  const role = trimmed(body.role) as Role;
  if (!SIGNUP_ROLES.includes(role)) {
    throw badRequest(`Choose one of: ${SIGNUP_ROLES.map((entry) => ROLE_LABELS[entry]).join(', ')}`);
  }
  return signedIn(await createAccount(input, role), 201);
};

export const login: Handler = async ({ body, ip }) => {
  await limitAttempts('login', ip);
  const identifier = trimmed(body.identifier);
  const password = typeof body.password === 'string' ? body.password : '';

  const user = await db().user.findFirst({
    where: { OR: [{ email: identifier.toLowerCase() }, { username: identifier }] },
    omit: { password: false },
  });
  const matches = await bcrypt.compare(password, user?.password ?? NO_ACCOUNT_HASH);
  if (!user || !matches) throw badRequest('Invalid identifier or password');
  return signedIn(user);
};

export const me: Handler = async ({ user }) => ok(account(user));

/** Gives the same answer at the same speed for every address, so nobody can find out who has an account. */
export const forgotPassword: Handler = async ({ body, ip }) => {
  await limitAttempts('forgot-password', ip);
  const email = trimmed(body.email).toLowerCase();

  after(async () => {
    try {
      const user = await db().user.findUnique({ where: { email } });
      if (!user) return;
      const token = randomBytes(32).toString('hex');
      // Only the hash is stored: reading the database does not reveal a usable link.
      await db().user.update({
        where: { id: user.id },
        data: { resetTokenHash: sha256(token), resetExpiresAt: new Date(Date.now() + RESET_LIFETIME_MS) },
      });
      await sendResetEmail(user.email, token);
    } catch (error) {
      console.error('The password-reset email could not be sent', error);
    }
  });
  return { body: { ok: true } };
};

export const resetPassword: Handler = async ({ body, ip }) => {
  await limitAttempts('reset-password', ip);
  const password = checkPassword(body.password);
  if (password !== body.passwordConfirmation) throw badRequest('Passwords do not match');

  const resetTokenHash = sha256(trimmed(body.code));
  const user = await db().user.findFirst({ where: { resetTokenHash, resetExpiresAt: { gt: new Date() } } });
  if (!user) throw badRequest('This reset link is not valid any more. Please ask for a new one.');

  return signedIn(
    await db().user.update({
      where: { id: user.id },
      data: { password: await hashPassword(password), resetTokenHash: null, resetExpiresAt: null },
    })
  );
};
