import { BLOG_ROLES, ROLES, STAFF_ROLES, type Role } from '@shared/roles';
import { userFromToken } from './auth';
import * as account from './handlers/account';
import * as admin from './handlers/admin';
import * as blog from './handlers/blog';
import * as courses from './handlers/courses';
import * as learning from './handlers/learning';
import * as quiz from './handlers/quiz';
import { badRequest, forbidden, HttpError, type Context, type Handler, type Reply } from './http';
import { hasNullByte } from './rules';

type Access = 'public' | readonly Role[];

const SIGNED_IN = Object.values(ROLES) as Role[];
const STUDENT: Role[] = [ROLES.STUDENT];
const ADMIN: Role[] = [ROLES.ADMIN];

/**
 * The whole API on one screen: every route with the roles that may use it.
 * The role is checked here, before a handler runs. "Own courses only" depends on
 * the record, so the handlers check that. Fixed paths come before `:id` paths.
 */
const ROUTES: [method: string, path: string, access: Access, handler: Handler][] = [
  ['POST', '/auth/local', 'public', account.login],
  ['POST', '/auth/forgot-password', 'public', account.forgotPassword],
  ['POST', '/auth/reset-password', 'public', account.resetPassword],
  ['POST', '/account/register', 'public', account.register],
  ['GET', '/account/me', SIGNED_IN, account.me],

  ['GET', '/courses', 'public', courses.list],
  ['GET', '/courses/mine', STAFF_ROLES, courses.mine],
  ['POST', '/courses', STAFF_ROLES, courses.create],
  ['GET', '/courses/:id', 'public', courses.read],
  ['PUT', '/courses/:id', STAFF_ROLES, courses.update],
  ['DELETE', '/courses/:id', STAFF_ROLES, courses.remove],
  ['POST', '/courses/:id/cover', STAFF_ROLES, courses.uploadCover],
  ['GET', '/courses/:id/progress', STAFF_ROLES, courses.studentProgress],
  ['GET', '/courses/:id/my-progress', STUDENT, courses.myProgress],

  ['GET', '/lessons/:id', SIGNED_IN, learning.readLesson],
  ['POST', '/lessons', STAFF_ROLES, learning.createLesson],
  ['PUT', '/lessons/:id', STAFF_ROLES, learning.updateLesson],
  ['DELETE', '/lessons/:id', STAFF_ROLES, learning.removeLesson],
  ['POST', '/enrollments', STUDENT, learning.enroll],
  ['GET', '/enrollments/me', STUDENT, learning.myEnrollments],
  ['POST', '/lesson-progresses/complete', STUDENT, learning.complete],
  ['POST', '/lesson-progresses/uncomplete', STUDENT, learning.uncomplete],

  ['GET', '/courses/:id/quiz', SIGNED_IN, quiz.readQuiz],
  ['PUT', '/courses/:id/quiz', STAFF_ROLES, quiz.saveQuiz],
  ['DELETE', '/courses/:id/quiz', STAFF_ROLES, quiz.removeQuiz],
  ['POST', '/courses/:id/quiz/submit', STUDENT, quiz.submitQuiz],
  ['GET', '/quiz-attempts/me', STUDENT, quiz.myAttempts],
  ['GET', '/quiz-attempts/course/:id', STAFF_ROLES, quiz.courseAttempts],
  ['PUT', '/quiz-attempts/:id/grade', STAFF_ROLES, quiz.gradeAttempt],

  ['GET', '/blog-posts', 'public', blog.list],
  ['GET', '/blog-posts/mine', BLOG_ROLES, blog.mine],
  ['POST', '/blog-posts', BLOG_ROLES, blog.create],
  ['GET', '/blog-posts/editor/:id', BLOG_ROLES, blog.readForEditor],
  ['GET', '/blog-posts/:id', 'public', blog.read],
  ['PUT', '/blog-posts/:id', BLOG_ROLES, blog.update],
  ['DELETE', '/blog-posts/:id', BLOG_ROLES, blog.remove],

  ['GET', '/admin-panel/stats', ADMIN, admin.stats],
  ['GET', '/admin-panel/users', ADMIN, admin.users],
  ['POST', '/admin-panel/users', ADMIN, admin.createUser],
  ['PUT', '/admin-panel/users/:id', ADMIN, admin.updateUserName],
  ['PUT', '/admin-panel/users/:id/role', ADMIN, admin.updateUserRole],
  ['DELETE', '/admin-panel/users/:id', ADMIN, admin.deleteUser],
];

const match = (pattern: string, segments: string[]): Record<string, string> | null => {
  const parts = pattern.slice(1).split('/');
  if (parts.length !== segments.length) return null;
  const params: Record<string, string> = {};
  for (const [index, part] of parts.entries()) {
    if (part.startsWith(':')) params[part.slice(1)] = segments[index];
    else if (part !== segments[index]) return null;
  }
  return params;
};

const parse = (path: string) => {
  try {
    const { pathname, searchParams } = new URL(`http://api${path}`);
    return { segments: pathname.split('/').filter(Boolean).map(decodeURIComponent), query: searchParams };
  } catch {
    throw badRequest('The address is not valid');
  }
};

export type ApiRequest = {
  method: string;
  /** Without the `/api` prefix, with the query string. */
  path: string;
  body?: unknown;
  token: string | null;
  ip: string;
};

const dispatch = async ({ method, path, body, token, ip }: ApiRequest): Promise<Reply> => {
  const { segments, query } = parse(path);
  // Postgres cannot store the NUL character, and no real input contains it.
  if (hasNullByte([segments, [...query], body])) throw badRequest('The request contains an invalid character');

  for (const [routeMethod, pattern, access, handler] of ROUTES) {
    const params = routeMethod === method ? match(pattern, segments) : null;
    if (!params) continue;

    const form = body instanceof FormData ? body : null;
    const fields = body && typeof body === 'object' && !form ? (body as Context['body']) : {};
    const ctx = { params, query, ip, form, body: fields } as Context;

    if (access !== 'public') {
      if (!token) throw forbidden('Please sign in to continue');
      ctx.user = await userFromToken(token);
      if (!access.includes(ctx.user.role)) throw forbidden('Your role does not allow that action');
    }
    return handler(ctx);
  }
  throw new HttpError(404, 'Not found');
};

/** Runs one API request. Both the `/api` address and the pages go through here. */
export const handleApi = async (request: ApiRequest): Promise<{ status: number; body: unknown }> => {
  try {
    const { status = 200, body } = await dispatch(request);
    return { status, body };
  } catch (error) {
    const known = error instanceof HttpError;
    if (!known) console.error(`${request.method} ${request.path.split('?')[0]} failed`, error);
    const status = known ? error.status : 500;
    return { status, body: { data: null, error: { status, message: known ? error.message : 'Something went wrong' } } };
  }
};

/** The visitor's address. Vercel sets this header itself, so it cannot be made up there. */
export const visitorIp = (headers: Headers) => headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown';
