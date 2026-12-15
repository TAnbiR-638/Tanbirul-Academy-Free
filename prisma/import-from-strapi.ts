import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import bcrypt from 'bcryptjs';
import pg from 'pg';

import type { AttemptStatus, PostStatus, Prisma, Role } from '../src/generated/prisma/client';
import { hashPassword } from '../src/server/accounts';
import { db } from '../src/server/db';
import type { Question } from '../src/server/grading';
import { detectImageType, storeImage } from '../src/server/images';
import { checkPassword } from '../src/server/rules';

/**
 * One-time move of everything from the old Strapi database into an EMPTY new one.
 * The old database is only read. People keep their passwords, and courses, lessons
 * and posts keep their ids, so old links still work.
 *
 *   STRAPI_DATABASE_URL  the old Postgres (default: the old docker-compose database)
 *   STRAPI_PUBLIC_DIR    the old backend/public folder, only for uploaded covers
 *   SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD  this account gets this new password,
 *                        because the old default one is public
 */
const SOURCE = process.env.STRAPI_DATABASE_URL || 'postgresql://strapi:strapi@localhost:5433/tanbirul_academy';
const PUBLIC_DIR = process.env.STRAPI_PUBLIC_DIR || '../Tanbirul-Academy/backend/public';
const PUBLIC_PASSWORDS = ['Admin12345', 'Manager12345', 'Teach12345', 'Learn12345'];

const old = new pg.Client({ connectionString: SOURCE });
const rows = async <T>(sql: string) => (await old.query(sql)).rows as T[];

const uploadedCover = async (url: string) => {
  const bytes = /^https?:/.test(url)
    ? Buffer.from(await (await fetch(url)).arrayBuffer())
    : await readFile(join(PUBLIC_DIR, url));
  const type = detectImageType(bytes);
  if (!type) throw new Error(`The cover ${url} is not a PNG, JPG or WebP image`);
  return storeImage(bytes, type);
};

const main = async () => {
  if ((await db().user.count()) || (await db().course.count())) {
    throw new Error('The new database already has data. The import only runs on an empty one.');
  }
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@tanbirulacademy.com').toLowerCase();
  const adminPassword = checkPassword(process.env.SEED_ADMIN_PASSWORD);
  await old.connect();

  type OldUser = { id: number; username: string; email: string; password: string; full_name: string | null; blocked: boolean | null; created_at: Date; role: Role };
  const users = await rows<OldUser>(`
    SELECT u.*, r.type AS role FROM up_users u
    JOIN up_users_role_lnk l ON l.user_id = u.id JOIN up_roles r ON r.id = l.role_id
    WHERE r.type IN ('admin', 'content_manager', 'instructor', 'student') ORDER BY u.id`);

  const courses = await rows<{ id: string; title: string; slug: string; description: string; cover: string | null; created: Date; owner: number; file: string | null }>(`
    SELECT c.document_id AS id, c.title, c.slug, coalesce(c.description, '') AS description,
           c.cover_image_url AS cover, c.created_at AS created, o.user_id AS owner,
           (SELECT f.url FROM files_related_mph m JOIN files f ON f.id = m.file_id
             WHERE m.related_id = c.id AND m.related_type = 'api::course.course' LIMIT 1) AS file
    FROM courses c JOIN courses_owner_lnk o ON o.course_id = c.id ORDER BY c.id`);

  const lessons = await rows<Prisma.LessonCreateManyInput>(`
    SELECT l.document_id AS id, l.title, coalesce(l.content, '') AS content, nullif(l.video_url, '') AS "videoUrl",
           coalesce(l."order", 1) AS "order", c.document_id AS "courseId"
    FROM lessons l JOIN lessons_course_lnk k ON k.lesson_id = l.id JOIN courses c ON c.id = k.course_id ORDER BY l.id`);

  const enrollments = await rows<Prisma.EnrollmentCreateManyInput>(`
    SELECT s.user_id AS "studentId", c.document_id AS "courseId", coalesce(e.enrolled_at, e.created_at) AS "enrolledAt"
    FROM enrollments e JOIN enrollments_student_lnk s ON s.enrollment_id = e.id
    JOIN enrollments_course_lnk k ON k.enrollment_id = e.id JOIN courses c ON c.id = k.course_id ORDER BY e.id`);

  const completions = await rows<Prisma.LessonProgressCreateManyInput>(`
    SELECT s.user_id AS "studentId", l.document_id AS "lessonId", coalesce(p.completed_at, p.created_at) AS "completedAt"
    FROM lesson_progresses p JOIN lesson_progresses_student_lnk s ON s.lesson_progress_id = p.id
    JOIN lesson_progresses_lesson_lnk k ON k.lesson_progress_id = p.id JOIN lessons l ON l.id = k.lesson_id ORDER BY p.id`);

  const quizzes = await rows<{ id: string; title: string; passingScore: number; courseId: string; questions: Question[] }>(`
    SELECT q.document_id AS id, q.title, coalesce(q.passing_score, 60) AS "passingScore", c.document_id AS "courseId",
           (SELECT json_agg(json_build_object(
              'type', coalesce(x.type, 'mcq'), 'prompt', x.prompt, 'options', coalesce(x.options, '[]'),
              'correctIndex', x.correct_index, 'modelAnswer', x.model_answer, 'explanation', x.explanation
            ) ORDER BY m."order") FROM quizzes_cmps m JOIN components_quiz_questions x ON x.id = m.cmp_id
            WHERE m.entity_id = q.id) AS questions
    FROM quizzes q JOIN quizzes_course_lnk k ON k.quiz_id = q.id JOIN courses c ON c.id = k.course_id ORDER BY q.id`);

  const attempts = await rows<{ id: string; score: number; totalQuestions: number; percentage: number; answers: object[]; status: AttemptStatus; submittedAt: Date; gradedAt: Date | null; studentId: number; quizId: string }>(`
    SELECT a.document_id AS id, a.score, a.total_questions AS "totalQuestions", a.percentage, a.answers, a.status,
           a.submitted_at AS "submittedAt", a.graded_at AS "gradedAt", s.user_id AS "studentId", q.document_id AS "quizId"
    FROM quiz_attempts a JOIN quiz_attempts_student_lnk s ON s.quiz_attempt_id = a.id
    JOIN quiz_attempts_quiz_lnk k ON k.quiz_attempt_id = a.id JOIN quizzes q ON q.id = k.quiz_id ORDER BY a.id`);

  const posts = await rows<Prisma.BlogPostCreateManyInput & { status: PostStatus }>(`
    SELECT b.document_id AS id, b.title, b.slug, coalesce(b.excerpt, '') AS excerpt, b.body, nullif(b.cover_image_url, '') AS "coverImageUrl",
           b.status, b.published_date AS "publishedDate", b.updated_at AS "updatedAt", a.user_id AS "authorId"
    FROM blog_posts b JOIN blog_posts_author_lnk a ON a.blog_post_id = b.id ORDER BY b.id`);

  const passwordOf = new Map<number, string>();
  for (const user of users) {
    const isAdmin = user.email.toLowerCase() === adminEmail;
    passwordOf.set(user.id, isAdmin ? await hashPassword(adminPassword) : user.password);
  }
  const covers = new Map<string, { coverImageUrl: string; coverFileId: string }>();
  for (const { id, file } of courses) {
    if (!file) continue;
    const { url, fileId } = await uploadedCover(file);
    covers.set(id, { coverImageUrl: url, coverFileId: fileId });
  }

  // All or nothing: a failure leaves the new database empty, ready for another try.
  await db().$transaction(
    async (tx) => {
      const newId = new Map<number, number>();
      for (const user of users) {
        const { id } = await tx.user.create({
          data: {
            email: user.email.toLowerCase(),
            username: user.username,
            fullName: user.full_name || user.username,
            password: passwordOf.get(user.id)!,
            role: user.role,
            createdAt: user.created_at,
          },
        });
        newId.set(user.id, id);
      }
      const userId = (id: number) => {
        const found = newId.get(id);
        if (!found) throw new Error(`Old user ${id} has no LMS role, but owns data. Give them a role first.`);
        return found;
      };

      await tx.course.createMany({
        data: courses.map(({ id, title, slug, description, cover, created, owner }) => ({
          id, title, slug, description, coverImageUrl: cover || null, createdAt: created, ownerId: userId(owner), ...covers.get(id),
        })),
      });
      await tx.lesson.createMany({ data: lessons });
      await tx.enrollment.createMany({ data: enrollments.map((row) => ({ ...row, studentId: userId(row.studentId) })), skipDuplicates: true });
      await tx.lessonProgress.createMany({ data: completions.map((row) => ({ ...row, studentId: userId(row.studentId) })), skipDuplicates: true });
      await tx.quiz.createMany({ data: quizzes.map((quiz) => ({ ...quiz, questions: quiz.questions ?? [] })) });
      await tx.quizAttempt.createMany({
        data: attempts.map((row) => ({
          ...row,
          studentId: userId(row.studentId),
          // Attempts from before explanations existed have no such field.
          answers: row.answers.map((answer) => ({ explanation: null, ...answer })),
        })),
      });
      await tx.blogPost.createMany({ data: posts.map((post) => ({ ...post, authorId: userId(post.authorId) })) });
    },
    { timeout: 120_000 }
  );

  console.table({
    users: users.length, courses: courses.length, lessons: lessons.length, enrollments: enrollments.length,
    completions: completions.length, quizzes: quizzes.length, attempts: attempts.length, posts: posts.length, covers: covers.size,
  });

  for (const user of users) {
    if (user.blocked) console.warn(`WARNING: ${user.email} was blocked in Strapi. There is no blocking here: delete the account.`);
    const hash = passwordOf.get(user.id)!;
    const isPublic = (await Promise.all(PUBLIC_PASSWORDS.map((password) => bcrypt.compare(password, hash)))).some(Boolean);
    if (isPublic) console.warn(`WARNING: ${user.email} (${user.role}) still has a password that is public. Delete it or change it before going live.`);
  }
};

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await old.end().catch(() => {});
    await db().$disconnect();
  });
