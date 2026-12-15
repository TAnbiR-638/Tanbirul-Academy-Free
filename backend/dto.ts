import type { Prisma } from '@backend/generated/prisma/client';
import type { Account } from './db';
import type { Question, ReviewRow } from './grading';

/**
 * Every response is built by hand from these functions, never from a raw database
 * row. So a password hash, an answer key or an email cannot slip into a response
 * just because a column exists.
 */

/** A course owner or blog author as anyone may see them: no email address. */
const PUBLIC_PROFILE = { id: true, username: true, fullName: true, role: true } as const;
const ACCOUNT = { ...PUBLIC_PROFILE, email: true } as const;

/** What to load for a course; `courseSummary` and `courseDetail` need exactly this. */
export const COURSE = {
  owner: { select: PUBLIC_PROFILE },
  lessons: { orderBy: [{ order: 'asc' }, { id: 'asc' }] },
  quiz: { select: { id: true } },
  _count: { select: { enrollments: true } },
} satisfies Prisma.CourseInclude;
export type FullCourse = Prisma.CourseGetPayload<{ include: typeof COURSE }>;

export const ATTEMPT = {
  student: { select: ACCOUNT },
  quiz: { include: { course: true } },
} satisfies Prisma.QuizAttemptInclude;
export type FullAttempt = Prisma.QuizAttemptGetPayload<{ include: typeof ATTEMPT }>;

export const POST = { author: { select: PUBLIC_PROFILE } } satisfies Prisma.BlogPostInclude;
type FullPost = Prisma.BlogPostGetPayload<{ include: typeof POST }>;

export const account = ({ id, username, fullName, role, email }: Pick<Account, keyof typeof ACCOUNT>) => ({
  id,
  username,
  fullName,
  role,
  email,
});

export const lessonSummary = (lesson: { id: string; title: string; order: number; videoUrl: string | null }) => ({
  id: lesson.id,
  title: lesson.title,
  order: lesson.order,
  hasVideo: Boolean(lesson.videoUrl),
});

export const lessonDetail = (lesson: Prisma.LessonGetPayload<{ include: { course: true } }>) => ({
  ...lessonSummary(lesson),
  content: lesson.content,
  videoUrl: lesson.videoUrl,
  courseId: lesson.course.id,
  courseTitle: lesson.course.title,
});

export const courseSummary = (course: FullCourse) => ({
  id: course.id,
  title: course.title,
  slug: course.slug,
  description: course.description,
  coverImageUrl: course.coverImageUrl,
  hasUploadedCover: Boolean(course.coverFileId),
  owner: course.owner,
  lessonCount: course.lessons.length,
  hasQuiz: Boolean(course.quiz),
  enrollmentCount: course._count.enrollments,
});

export const courseDetail = (course: FullCourse) => ({
  ...courseSummary(course),
  lessons: course.lessons.map(lessonSummary),
});

type QuizRow = { id: string; title: string; passingScore: number; questions: unknown };
const quizShape = (quiz: QuizRow, question: (question: Question) => object) => ({
  id: quiz.id,
  title: quiz.title,
  passingScore: quiz.passingScore,
  questions: (quiz.questions as Question[]).map((entry, index) => ({ index, ...question(entry) })),
});

/** For a student: no answer key, no explanation, no model answer. */
export const quizForStudent = (quiz: QuizRow) =>
  quizShape(quiz, ({ type, prompt, options }) => ({ type, prompt, options }));

export const quizForStaff = (quiz: QuizRow) => quizShape(quiz, (question) => question);

export const quizAttempt = (attempt: FullAttempt) => {
  const review = attempt.answers as unknown as ReviewRow[];
  const { passingScore, course } = attempt.quiz;
  return {
    id: attempt.id,
    score: attempt.score,
    totalQuestions: attempt.totalQuestions,
    percentage: attempt.percentage,
    status: attempt.status,
    pendingCount: review.filter((row) => row.isCorrect === null).length,
    passingScore,
    // A verdict only exists once every answer is marked.
    passed: attempt.status === 'graded' ? attempt.percentage >= passingScore : null,
    submittedAt: attempt.submittedAt,
    gradedAt: attempt.gradedAt,
    courseId: course.id,
    courseTitle: course.title,
    courseSlug: course.slug,
    student: account(attempt.student),
    review,
  };
};

export const postSummary = (post: FullPost) => ({
  id: post.id,
  title: post.title,
  slug: post.slug,
  excerpt: post.excerpt,
  coverImageUrl: post.coverImageUrl,
  status: post.status,
  publishedDate: post.publishedDate,
  author: post.author,
});

export const postDetail = (post: FullPost) => ({ ...postSummary(post), body: post.body });

/** completed / total / percentage. Always derived, so it cannot drift or pass 100. */
export const progressOf = (lessons: { id: string }[], completions: { lessonId: string }[]) => {
  const done = new Set(completions.map((row) => row.lessonId));
  const completedLessonIds = lessons.map((lesson) => lesson.id).filter((id) => done.has(id));
  return {
    completed: completedLessonIds.length,
    total: lessons.length,
    percentage: lessons.length === 0 ? 0 : Math.round((completedLessonIds.length / lessons.length) * 100),
    completedLessonIds,
  };
};
