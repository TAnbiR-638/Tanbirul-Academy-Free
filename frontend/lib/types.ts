import type { Role } from '@shared/roles';

export type SessionUser = {
  id: number;
  username: string;
  email: string;
  fullName: string;
  role: Role | null;
};

/** A course owner or blog author. The public API never includes their email. */
export type PublicProfile = Omit<SessionUser, 'email'>;

export type Paginated<T> = {
  data: T[];
  meta: { page: number; pageSize: number; total: number; pageCount: number };
};

export type CourseSummary = {
  id: string;
  title: string;
  slug: string;
  description: string;
  coverImageUrl: string | null;
  hasUploadedCover: boolean;
  owner: PublicProfile | null;
  lessonCount: number;
  hasQuiz: boolean;
  enrollmentCount: number;
};

export type LessonSummary = {
  id: string;
  title: string;
  order: number;
  hasVideo: boolean;
};

export type CourseDetail = CourseSummary & { lessons: LessonSummary[] };

export type LessonDetail = LessonSummary & {
  content: string;
  videoUrl: string | null;
  courseId: string | null;
  courseTitle: string | null;
};

export type Progress = {
  completed: number;
  total: number;
  percentage: number;
  completedLessonIds: string[];
};

export type EnrollmentWithProgress = {
  id: string;
  enrolledAt: string;
  course: CourseSummary;
  progress: Progress;
};

export type AttemptStatus = 'graded' | 'pending_review';

export type AttemptSummary = {
  score: number;
  totalQuestions: number;
  percentage: number;
  submittedAt: string;
  status: AttemptStatus;
};

export type MyCourseProgress = {
  course: { id: string; title: string; slug: string; hasQuiz: boolean };
  lessons: LessonSummary[];
  progress: Progress;
  latestAttempt: AttemptSummary | null;
};

export type StudentProgressRow = {
  student: SessionUser;
  enrolledAt: string;
  progress: Progress;
  pendingReviews: number;
  quiz: AttemptSummary | null;
};

export type CourseStudentProgress = {
  course: { id: string; title: string; slug: string; totalLessons: number };
  students: StudentProgressRow[];
};

export type QuestionType = 'mcq' | 'written';

/** What a student receives: options, but no answer key. */
export type QuizQuestionForStudent = {
  index: number;
  type: QuestionType;
  prompt: string;
  options: string[];
};

/** What staff receive while editing: the answer key and model answer included. */
export type QuizQuestionForStaff = QuizQuestionForStudent & {
  correctIndex: number | null;
  modelAnswer: string | null;
  explanation: string | null;
};

export type QuizForStudent = {
  id: string;
  title: string;
  passingScore: number;
  questions: QuizQuestionForStudent[];
};

export type QuizForStaff = Omit<QuizForStudent, 'questions'> & {
  questions: QuizQuestionForStaff[];
};

/** One row of a submitted attempt. `isCorrect: null` = written answer awaiting a mark. */
export type GradedAnswer = {
  questionIndex: number;
  type: QuestionType;
  prompt: string;
  options: string[];
  selectedIndex: number | null;
  correctIndex: number | null;
  answerText: string | null;
  isCorrect: boolean | null;
  feedback: string;
  /** MCQ only: why the correct option is correct. */
  explanation: string | null;
};

export type QuizResult = {
  id: string;
  score: number;
  totalQuestions: number;
  percentage: number;
  status: AttemptStatus;
  pendingCount: number;
  passed: boolean | null;
  passingScore: number;
  submittedAt: string;
  review: GradedAnswer[];
};

export type StoredAttempt = QuizResult & {
  gradedAt: string | null;
  courseId: string | null;
  courseTitle: string | null;
  courseSlug: string | null;
  student: SessionUser | null;
};

export type BlogStatus = 'draft' | 'published';

export type BlogPostSummary = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  coverImageUrl: string | null;
  status: BlogStatus;
  publishedDate: string | null;
  author: PublicProfile | null;
};

export type BlogPostDetail = BlogPostSummary & { body: string };

export type AdminStats = {
  usersByRole: { role: Role; label: string; count: number }[];
  totalUsers: number;
  courses: number;
  lessons: number;
  enrollments: number;
  quizzes: number;
  quizAttempts: number;
  blogPosts: { published: number; draft: number };
};

export type ManagedUser = SessionUser & {
  roleLabel: string;
  createdAt: string;
};

/** Shape returned by every Server Action in frontend/actions. */
export type ActionState = { ok: boolean; message: string } | null;
