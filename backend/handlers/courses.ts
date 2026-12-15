import { STAFF_ROLES } from '@shared/roles';
import { canManageCourse, hasPlatformReach } from '../auth';
import { db, type Account } from '../db';
import { account, COURSE, courseDetail, courseSummary, lessonSummary, progressOf, type FullCourse } from '../dto';
import { badRequest, forbidden, HttpError, notFound, ok, type Handler } from '../http';
import { detectImageType, MAX_UPLOAD_BYTES, removeImage, storeImage } from '../images';
import { optionalText, paging, text, trimmed, userId, webLink } from '../rules';
import { saveWithSlug } from '../slug';

/** Public pages use the slug, management pages the id; both work everywhere. */
export const findCourse = async (idOrSlug: string): Promise<FullCourse> => {
  const course = await db().course.findFirst({ where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] }, include: COURSE });
  if (!course) throw notFound('Course not found');
  return course;
};

export const findManagedCourse = async (user: Account, idOrSlug: string) => {
  const course = await findCourse(idOrSlug);
  if (!canManageCourse(user, course)) throw forbidden('You can only manage your own courses');
  return course;
};

export const isEnrolled = async (studentId: number, courseId: string) =>
  Boolean(await db().enrollment.findUnique({ where: { studentId_courseId: { studentId, courseId } } }));

const findOwnerId = async (value: unknown) => {
  const id = userId(value);
  const owner = id && (await db().user.findUnique({ where: { id } }));
  if (!owner || !STAFF_ROLES.includes(owner.role)) throw badRequest('The course owner must be an existing staff member');
  return owner.id;
};

const TITLE = { min: 3, max: 120 };
const readDescription = (value: unknown) => optionalText(value, 'The description', 10000);
const readCoverLink = (value: unknown) => webLink(value, 'The cover link');
const slugTaken = (exceptId = '') => async (slug: string) =>
  (await db().course.count({ where: { slug, NOT: { id: exceptId } } })) > 0;

/** The public catalogue. */
export const list: Handler = async ({ query }) => {
  const { page, pageSize, skip, take } = paging(query, 12);
  const contains = { contains: query.get('q')?.trim() ?? '', mode: 'insensitive' as const };
  const where = contains.contains ? { OR: [{ title: contains }, { description: contains }] } : {};

  const [courses, total] = await Promise.all([
    db().course.findMany({ where, include: COURSE, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], skip, take }),
    db().course.count({ where }),
  ]);
  return {
    body: { data: courses.map(courseSummary), meta: { page, pageSize, total, pageCount: Math.ceil(total / pageSize) } },
  };
};

export const read: Handler = async ({ params }) => ok(courseDetail(await findCourse(params.id)));

/** Admin and Content Manager see every course, an Instructor their own. */
export const mine: Handler = async ({ user }) => {
  const courses = await db().course.findMany({
    where: hasPlatformReach(user) ? {} : { ownerId: user.id },
    include: COURSE,
    orderBy: { createdAt: 'desc' },
    take: 200,
  });
  return ok(courses.map(courseSummary));
};

export const create: Handler = async ({ user, body }) => {
  const title = text(body.title, 'A course title', TITLE);
  const data = {
    title,
    description: readDescription(body.description),
    coverImageUrl: readCoverLink(body.coverImageUrl),
    // An Instructor always owns what they create; the others may hand it to someone.
    ownerId: hasPlatformReach(user) && body.ownerId ? await findOwnerId(body.ownerId) : user.id,
  };
  const course = await saveWithSlug(title, slugTaken(), (slug) =>
    db().course.create({ data: { ...data, slug }, include: COURSE })
  );
  return ok(courseDetail(course), 201);
};

export const update: Handler = async ({ user, params, body }) => {
  const course = await findManagedCourse(user, params.id);
  const title = trimmed(body.title) ? text(body.title, 'A course title', TITLE) : course.title;

  // A field that was not sent stays as it is.
  const data = {
    title,
    ...(body.description !== undefined && { description: readDescription(body.description) }),
    // Sending a link, or an empty one, replaces an uploaded cover.
    ...(body.coverImageUrl !== undefined && { coverImageUrl: readCoverLink(body.coverImageUrl), coverFileId: null }),
    ...(body.ownerId !== undefined && hasPlatformReach(user) && { ownerId: await findOwnerId(body.ownerId) }),
  };
  const save = (slug: string) =>
    db().course.update({ where: { id: course.id }, data: { ...data, slug }, include: COURSE });

  const updated = title === course.title ? await save(course.slug) : await saveWithSlug(title, slugTaken(course.id), save);
  if (body.coverImageUrl !== undefined) await removeImage(course.coverFileId);
  return ok(courseDetail(updated));
};

/** Multipart, one image in the field "files". The old file is deleted: one per course. */
export const uploadCover: Handler = async ({ user, params, form }) => {
  const course = await findManagedCourse(user, params.id);
  const files = (form?.getAll('files') ?? []).filter((entry) => entry instanceof File);
  if (files.length !== 1) throw badRequest('Send exactly one image file');
  if (files[0].size > MAX_UPLOAD_BYTES) throw new HttpError(413, 'The cover image must be 2 MB or smaller');

  const bytes = Buffer.from(await files[0].arrayBuffer());
  const type = detectImageType(bytes);
  if (!type) throw badRequest('The cover must be a PNG, JPG or WebP image');

  const { url, fileId } = await storeImage(bytes, type);
  const updated = await db().course.update({
    where: { id: course.id },
    data: { coverImageUrl: url, coverFileId: fileId },
    include: COURSE,
  });
  await removeImage(course.coverFileId);
  return ok(courseDetail(updated));
};

/** Lessons, quiz, attempts, enrollments and progress go with it (onDelete: Cascade). */
export const remove: Handler = async ({ user, params }) => {
  const course = await findManagedCourse(user, params.id);
  await db().course.delete({ where: { id: course.id } });
  await removeImage(course.coverFileId);
  return ok({ id: course.id, deleted: true });
};

type Attempt = { score: number; totalQuestions: number; percentage: number; submittedAt: Date; status: string };
const attemptBrief = ({ score, totalQuestions, percentage, submittedAt, status }: Attempt) => ({
  score,
  totalQuestions,
  percentage,
  submittedAt,
  status,
});

/** Every enrolled student's progress, best quiz result and answers waiting for a mark. */
export const studentProgress: Handler = async ({ user, params }) => {
  const course = await findManagedCourse(user, params.id);
  const enrollments = await db().enrollment.findMany({
    where: { courseId: course.id },
    include: {
      student: {
        include: {
          completions: { where: { lesson: { courseId: course.id } } },
          attempts: { where: { quiz: { courseId: course.id } }, orderBy: { percentage: 'desc' }, omit: { answers: true } },
        },
      },
    },
    take: 1000,
  });

  const students = enrollments
    .map(({ student, enrolledAt }) => ({
      student: account(student),
      enrolledAt,
      progress: progressOf(course.lessons, student.completions),
      pendingReviews: student.attempts.filter((attempt) => attempt.status === 'pending_review').length,
      quiz: student.attempts[0] ? attemptBrief(student.attempts[0]) : null,
    }))
    .sort((a, b) => b.progress.percentage - a.progress.percentage);

  return ok({
    course: { id: course.id, title: course.title, slug: course.slug, totalLessons: course.lessons.length },
    students,
  });
};

export const myProgress: Handler = async ({ user, params }) => {
  const course = await findCourse(params.id);
  if (!(await isEnrolled(user.id, course.id))) throw forbidden('Enroll in this course first');

  const [completions, latest] = await Promise.all([
    db().lessonProgress.findMany({ where: { studentId: user.id, lesson: { courseId: course.id } } }),
    db().quizAttempt.findFirst({
      where: { studentId: user.id, quiz: { courseId: course.id } },
      orderBy: { submittedAt: 'desc' },
    }),
  ]);
  return ok({
    course: { id: course.id, title: course.title, slug: course.slug, hasQuiz: Boolean(course.quiz) },
    lessons: course.lessons.map(lessonSummary),
    progress: progressOf(course.lessons, completions),
    latestAttempt: latest ? attemptBrief(latest) : null,
  });
};
