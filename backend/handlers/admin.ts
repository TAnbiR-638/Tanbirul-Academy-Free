import { ROLE_LABELS, ROLES, type Role } from '@shared/roles';
import { createAccount } from '../accounts';
import { db, type Account } from '../db';
import { account } from '../dto';
import { badRequest, notFound, ok, type Handler } from '../http';
import { accountInput, text, trimmed, userId } from '../rules';

const ALL_ROLES = Object.values(ROLES) as Role[];

const managedUser = (user: Account) => ({
  ...account(user),
  roleLabel: ROLE_LABELS[user.role],
  createdAt: user.createdAt,
});

const readRole = (value: unknown): Role => {
  if (!ALL_ROLES.includes(value as Role)) throw badRequest(`role must be one of: ${ALL_ROLES.join(', ')}`);
  return value as Role;
};

/** The numbers on the dashboard, all counted from the rows themselves. */
export const stats: Handler = async () => {
  const [byRole, courses, lessons, enrollments, quizzes, quizAttempts, published, draft] = await Promise.all([
    db().user.groupBy({ by: ['role'], _count: true }),
    db().course.count(),
    db().lesson.count(),
    db().enrollment.count(),
    db().quiz.count(),
    db().quizAttempt.count(),
    db().blogPost.count({ where: { status: 'published' } }),
    db().blogPost.count({ where: { status: 'draft' } }),
  ]);
  const usersByRole = ALL_ROLES.map((role) => ({
    role,
    label: ROLE_LABELS[role],
    count: byRole.find((entry) => entry.role === role)?._count ?? 0,
  }));
  return ok({
    usersByRole,
    totalUsers: usersByRole.reduce((sum, entry) => sum + entry.count, 0),
    courses,
    lessons,
    enrollments,
    quizzes,
    quizAttempts,
    blogPosts: { published, draft },
  });
};

export const users: Handler = async ({ query }) => {
  const contains = { contains: query.get('q')?.trim() ?? '', mode: 'insensitive' as const };
  const found = await db().user.findMany({
    where: contains.contains ? { OR: [{ email: contains }, { username: contains }, { fullName: contains }] } : {},
    orderBy: { createdAt: 'desc' },
    take: 500,
  });
  return ok(found.map(managedUser));
};

/** Unlike public sign-up, any role may be given: only an admin reaches this. */
export const createUser: Handler = async ({ body }) => {
  const role = readRole(trimmed(body.role));
  return ok(managedUser(await createAccount(accountInput({ ...body, username: undefined }), role)), 201);
};

const findUser = async (value: string) => {
  const id = userId(value);
  if (!id) throw badRequest('Invalid user id');
  const target = await db().user.findUnique({ where: { id } });
  if (!target) throw notFound('User not found');
  return target;
};

/**
 * The account to delete or give another role. Never the admin's own: they stay an
 * admin, so at least one always remains.
 */
const findTarget = async (admin: Account, value: string, ownAccount: string) => {
  if (userId(value) === admin.id) throw badRequest(ownAccount);
  return findUser(value);
};

/** An admin may correct any name, their own included. */
export const updateUserName: Handler = async ({ params, body }) => {
  const target = await findUser(params.id);
  const fullName = text(body.fullName, 'A name', { max: 100 });
  return ok(managedUser(await db().user.update({ where: { id: target.id }, data: { fullName } })));
};

export const updateUserRole: Handler = async ({ user, params, body }) => {
  const target = await findTarget(user, params.id, 'You cannot change your own role');
  const role = readRole(body.role);
  return ok(managedUser(await db().user.update({ where: { id: target.id }, data: { role } })));
};

/** Learning records go with the user; courses and posts are handed to the admin. */
export const deleteUser: Handler = async ({ user, params }) => {
  const target = await findTarget(user, params.id, 'You cannot delete your own account');
  const [courses, posts] = await db().$transaction([
    db().course.updateMany({ where: { ownerId: target.id }, data: { ownerId: user.id } }),
    db().blogPost.updateMany({ where: { authorId: target.id }, data: { authorId: user.id } }),
    db().user.delete({ where: { id: target.id } }),
  ]);
  return ok({ id: target.id, deleted: true, reassignedCourses: courses.count, reassignedPosts: posts.count });
};
