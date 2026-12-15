import { ROLES } from '@shared/roles';
import { canManageCourse } from '../auth';
import { db, isDuplicate, type Account } from '../db';
import { COURSE, courseSummary, lessonDetail, progressOf } from '../dto';
import { badRequest, forbidden, notFound, ok, type Handler } from '../http';
import { optionalText, recordId, text, trimmed, webLink } from '../rules';
import { findCourse, isEnrolled } from './courses';

// ---------------------------------------------------------------- lessons ----

const findLesson = async (id: string) => {
  const lesson = await db().lesson.findUnique({ where: { id }, include: { course: true } });
  if (!lesson) throw notFound('Lesson not found');
  return lesson;
};

const findManagedLesson = async (user: Account, id: string) => {
  const lesson = await findLesson(id);
  if (!canManageCourse(user, lesson.course)) throw forbidden('You can only change lessons of your own courses');
  return lesson;
};

const readTitle = (value: unknown) => text(value, 'A lesson title', { min: 2, max: 160 });
const readContent = (value: unknown) => optionalText(value, 'The lesson text', 100000);
const readVideo = (value: unknown) => webLink(value, 'The video link');

/** A whole position, or null when none was given. */
const readOrder = (value: unknown): number | null => {
  const order = Number(value);
  if (!(order > 0)) return null;
  if (!Number.isInteger(order) || order > 100000) throw badRequest('order must be a whole number up to 100000');
  return order;
};

/** Lesson bodies are only for enrolled students and the staff who manage the course. */
export const readLesson: Handler = async ({ user, params }) => {
  const lesson = await findLesson(params.id);
  const allowed =
    user.role === ROLES.STUDENT ? await isEnrolled(user.id, lesson.courseId) : canManageCourse(user, lesson.course);
  if (!allowed) throw forbidden('Enroll in this course to view its lessons');
  return ok(lessonDetail(lesson));
};

export const createLesson: Handler = async ({ user, body }) => {
  const course = await db().course.findUnique({
    where: { id: recordId(body.courseId, 'courseId') },
    include: { lessons: { select: { order: true } } },
  });
  if (!course) throw notFound('Course not found');
  if (!canManageCourse(user, course)) throw forbidden('You can only add lessons to your own courses');

  const lesson = await db().lesson.create({
    data: {
      courseId: course.id,
      title: readTitle(body.title),
      content: readContent(body.content),
      videoUrl: readVideo(body.videoUrl),
      // Without a position the lesson goes to the end.
      order: readOrder(body.order) ?? Math.max(0, ...course.lessons.map((entry) => entry.order)) + 1,
    },
    include: { course: true },
  });
  return ok(lessonDetail(lesson), 201);
};

export const updateLesson: Handler = async ({ user, params, body }) => {
  const lesson = await findManagedLesson(user, params.id);
  const updated = await db().lesson.update({
    where: { id: lesson.id },
    // A field that was not sent stays as it is.
    data: {
      ...(trimmed(body.title) && { title: readTitle(body.title) }),
      ...(body.content !== undefined && { content: readContent(body.content) }),
      ...(body.videoUrl !== undefined && { videoUrl: readVideo(body.videoUrl) }),
      order: readOrder(body.order) ?? lesson.order,
    },
    include: { course: true },
  });
  return ok(lessonDetail(updated));
};

export const removeLesson: Handler = async ({ user, params }) => {
  const lesson = await findManagedLesson(user, params.id);
  await db().lesson.delete({ where: { id: lesson.id } });
  return ok({ id: lesson.id, deleted: true });
};

// ------------------------------------------------------------ enrollments ----

/** Enrolling twice is a no-op: double clicks and old tabs are normal. */
export const enroll: Handler = async ({ user, body }) => {
  const course = await findCourse(recordId(body.courseId, 'courseId'));
  const key = { studentId: user.id, courseId: course.id };
  try {
    const { id } = await db().enrollment.create({ data: key });
    return ok({ id, course: courseSummary(course), alreadyEnrolled: false }, 201);
  } catch (error) {
    if (!isDuplicate(error)) throw error;
    const { id } = await db().enrollment.findUniqueOrThrow({ where: { studentId_courseId: key } });
    return ok({ id, course: courseSummary(course), alreadyEnrolled: true });
  }
};

export const myEnrollments: Handler = async ({ user }) => {
  const [enrollments, completions] = await Promise.all([
    db().enrollment.findMany({
      where: { studentId: user.id },
      include: { course: { include: COURSE } },
      orderBy: { enrolledAt: 'desc' },
      take: 200,
    }),
    db().lessonProgress.findMany({ where: { studentId: user.id } }),
  ]);
  return ok(
    enrollments.map(({ id, enrolledAt, course }) => ({
      id,
      enrolledAt,
      course: courseSummary(course),
      progress: progressOf(course.lessons, completions),
    }))
  );
};

// --------------------------------------------------------------- progress ----

const setCompleted =
  (completed: boolean): Handler =>
  async ({ user, body }) => {
    const { id: lessonId, courseId } = await findLesson(recordId(body.lessonId, 'lessonId'));
    if (!(await isEnrolled(user.id, courseId))) throw forbidden('Enroll in this course first');

    const row = { studentId: user.id, lessonId };
    // Marking twice keeps the one row; undoing twice finds nothing to delete.
    if (completed) await db().lessonProgress.createMany({ data: [row], skipDuplicates: true });
    else await db().lessonProgress.deleteMany({ where: row });

    const [lessons, completions] = await Promise.all([
      db().lesson.findMany({ where: { courseId }, select: { id: true }, orderBy: { order: 'asc' } }),
      db().lessonProgress.findMany({ where: { studentId: user.id, lesson: { courseId } } }),
    ]);
    return ok({ lessonId, completed, progress: progressOf(lessons, completions) });
  };

export const complete = setCompleted(true);
export const uncomplete = setCompleted(false);
