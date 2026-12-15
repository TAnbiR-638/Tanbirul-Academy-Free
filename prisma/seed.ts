import 'dotenv/config';

import { createAccount } from '../src/server/accounts';
import { db } from '../src/server/db';
import { accountInput } from '../src/server/rules';
import { DEMO_COURSES, DEMO_POSTS, DEMO_USERS } from './demo-content';

/**
 * Creates the first admin, and the demo or sample content if asked. Safe to run again and
 * again (every deployment does): existing data is never changed.
 */

/** Only an admin can make somebody an admin, so the first one has to come from here. */
const seedAdmin = async () => {
  if (await db().user.count({ where: { role: 'admin' } })) return;
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!password) {
    console.log('No admin yet. Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD and run the seed again.');
    return;
  }
  const email = process.env.SEED_ADMIN_EMAIL || 'admin@tanbirulacademy.com';
  await createAccount(accountInput({ fullName: 'Platform Admin', email, password }), 'admin');
  console.log(`Created the first admin: ${email}`);
};

const addCourses = async (ownerId: (owner: string) => number) => {
  for (const { owner, lessons, quiz, ...course } of DEMO_COURSES) {
    await db().course.create({
      data: {
        ...course,
        ownerId: ownerId(owner),
        lessons: { create: lessons.map((lesson, index) => ({ ...lesson, order: index + 1 })) },
        quiz: { create: quiz },
      },
    });
  }
};

const addPosts = async (posts: readonly (typeof DEMO_POSTS)[number][], authorId: number) => {
  await db().blogPost.createMany({
    data: posts.map((post) => ({
      ...post,
      authorId,
      publishedDate: post.status === 'published' ? new Date() : null,
    })),
  });
};

/** The same courses and the published posts, all owned by the first admin. Adds no accounts. */
const seedSamples = async () => {
  if (process.env.SEED_SAMPLE_CONTENT !== 'true') return;
  if ((await db().course.count()) || (await db().blogPost.count())) return;
  const admin = await db().user.findFirst({ where: { role: 'admin' }, orderBy: { id: 'asc' } });
  if (!admin) return;

  await addCourses(() => admin.id);
  await addPosts(DEMO_POSTS.filter((post) => post.status === 'published'), admin.id);
  console.log('Added the sample courses and posts, owned by the first admin.');
};

const seedDemo = async () => {
  if (process.env.SEED_DEMO_DATA !== 'true' || (await db().course.count())) return;

  const ids: Record<string, number> = {};
  for (const { role, ...input } of DEMO_USERS) {
    const existing = await db().user.findUnique({ where: { email: input.email } });
    ids[input.username] = (existing ?? (await createAccount(input, role))).id;
  }

  await addCourses((owner) => ids[owner]);

  // Both students join the first course and one of them finishes a lesson, so a
  // progress bar shows something real on the first sign-in.
  const first = await db().course.findUniqueOrThrow({
    where: { slug: DEMO_COURSES[0].slug },
    include: { lessons: { orderBy: { order: 'asc' } } },
  });
  await db().enrollment.createMany({
    data: [ids.student, ids.student2].map((studentId) => ({ studentId, courseId: first.id })),
  });
  await db().lessonProgress.create({ data: { studentId: ids.student, lessonId: first.lessons[0].id } });

  await addPosts(DEMO_POSTS, ids.manager);
  console.log('Added the demo courses, accounts and posts. Their passwords are public: delete them on a real site.');
};

const main = async () => {
  await seedAdmin();
  await seedDemo();
  await seedSamples();
};

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db().$disconnect());
