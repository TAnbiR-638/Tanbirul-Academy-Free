import type { Prisma } from '@backend/generated/prisma/client';
import { ROLES } from '@shared/roles';
import { canManageCourse } from '../auth';
import { db } from '../db';
import { ATTEMPT, quizAttempt, quizForStaff, quizForStudent } from '../dto';
import { applyMarks, gradeSubmission, summarise, type Question, type ReviewRow } from '../grading';
import { badRequest, forbidden, notFound, ok, type Handler } from '../http';
import { optionalText, trimmed } from '../rules';
import { findCourse, findManagedCourse, isEnrolled } from './courses';

const json = (value: unknown) => value as Prisma.InputJsonValue;

const parseQuestion = (raw: unknown, index: number): Question => {
  const question = (raw ?? {}) as Record<string, unknown>;
  const label = `Question ${index + 1}`;
  const prompt = optionalText(question.prompt, `${label}: the question text`, 5000);
  if (!prompt) throw badRequest(`${label}: the question text is required`);

  if (question.type === 'written') {
    const modelAnswer = optionalText(question.modelAnswer, `${label}: the model answer`, 5000) || null;
    return { type: 'written', prompt, options: [], correctIndex: null, modelAnswer, explanation: null };
  }

  const sent = (Array.isArray(question.options) ? question.options : []).map(trimmed);
  const options = sent.filter(Boolean);
  if (options.length < 2) throw badRequest(`${label}: give at least two options`);
  // Two identical options would leave a student guessing which one is "right".
  if (new Set(options).size !== options.length) throw badRequest(`${label}: every option must be different`);

  // The index points into the options as sent. Blank ones are dropped, so it is
  // moved along - otherwise the key would shift onto another option.
  const key = question.correctIndex;
  if (typeof key !== 'number' || !sent[key]) throw badRequest(`${label}: mark which option is the correct answer`);
  const correctIndex = sent.slice(0, key).filter(Boolean).length;

  const explanation = optionalText(question.explanation, `${label}: the explanation`, 2000) || null;
  return { type: 'mcq', prompt, options, correctIndex, modelAnswer: null, explanation };
};

export const readQuiz: Handler = async ({ user, params }) => {
  const course = await findCourse(params.id);
  const manages = canManageCourse(user, course);
  if (user.role === ROLES.STUDENT ? !(await isEnrolled(user.id, course.id)) : !manages) {
    throw forbidden('Enroll in this course to take its quiz');
  }
  const quiz = await db().quiz.findUnique({ where: { courseId: course.id } });
  return ok(quiz && (manages ? quizForStaff(quiz) : quizForStudent(quiz)));
};

export const saveQuiz: Handler = async ({ user, params, body }) => {
  const course = await findManagedCourse(user, params.id);
  if (!Array.isArray(body.questions) || body.questions.length === 0) {
    throw badRequest('A quiz needs at least one question');
  }
  const passingScore = Number(body.passingScore ?? NaN);
  const data = {
    title: optionalText(body.title, 'The quiz title', 255) || `${course.title} quiz`,
    passingScore: Number.isInteger(passingScore) ? Math.min(100, Math.max(0, passingScore)) : 60,
    questions: json(body.questions.map(parseQuestion)),
  };
  const quiz = await db().quiz.upsert({
    where: { courseId: course.id },
    create: { ...data, courseId: course.id },
    update: data,
  });
  return ok(quizForStaff(quiz));
};

export const removeQuiz: Handler = async ({ user, params }) => {
  const course = await findManagedCourse(user, params.id);
  if (!course.quiz) throw notFound('This course has no quiz');
  await db().quiz.delete({ where: { id: course.quiz.id } });
  return ok({ deleted: true });
};

/**
 * The browser sends only what was picked or written. The comparison happens here,
 * against the quiz as stored, so a score cannot be forged.
 */
export const submitQuiz: Handler = async ({ user, params, body }) => {
  const course = await findCourse(params.id);
  const quiz = await db().quiz.findUnique({ where: { courseId: course.id } });
  if (!quiz) throw notFound('This course has no quiz');
  if (!(await isEnrolled(user.id, course.id))) throw forbidden('Enroll in this course to take its quiz');
  if (!Array.isArray(body.answers)) throw badRequest('answers must be an array');

  const review = gradeSubmission(quiz.questions as unknown as Question[], body.answers);
  const { pendingCount, ...result } = summarise(review);
  const attempt = await db().quizAttempt.create({
    data: {
      ...result,
      studentId: user.id,
      quizId: quiz.id,
      answers: json(review),
      gradedAt: pendingCount === 0 ? new Date() : null,
    },
    include: ATTEMPT,
  });
  return ok(quizAttempt(attempt));
};

export const myAttempts: Handler = async ({ user }) => {
  const attempts = await db().quizAttempt.findMany({
    where: { studentId: user.id },
    include: ATTEMPT,
    orderBy: { submittedAt: 'desc' },
    take: 100,
  });
  return ok(attempts.map(quizAttempt));
};

export const courseAttempts: Handler = async ({ user, params }) => {
  const course = await findManagedCourse(user, params.id);
  const attempts = await db().quizAttempt.findMany({
    where: { quiz: { courseId: course.id } },
    include: ATTEMPT,
    orderBy: { submittedAt: 'desc' },
    take: 500,
  });
  return ok(attempts.map(quizAttempt));
};

/** Marks the written answers of one attempt; MCQ marks cannot be changed here. */
export const gradeAttempt: Handler = async ({ user, params, body }) => {
  const attempt = await db().quizAttempt.findUnique({ where: { id: params.id }, include: ATTEMPT });
  if (!attempt) throw notFound('Attempt not found');
  if (!canManageCourse(user, attempt.quiz.course)) throw forbidden('You can only grade attempts in your own courses');
  if (!Array.isArray(body.grades) || body.grades.length === 0) throw badRequest('grades must be a non-empty array');

  const review = applyMarks(attempt.answers as unknown as ReviewRow[], body.grades);
  const { pendingCount, ...result } = summarise(review);
  const updated = await db().quizAttempt.update({
    where: { id: attempt.id },
    data: { ...result, answers: json(review), gradedAt: pendingCount === 0 ? new Date() : null },
    include: ATTEMPT,
  });
  return ok(quizAttempt(updated));
};
