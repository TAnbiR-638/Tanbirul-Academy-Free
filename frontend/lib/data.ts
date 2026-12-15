import 'server-only';

import { apiFetch, apiFetchOptional } from './api';
import type {
  AdminStats,
  BlogPostDetail,
  BlogPostSummary,
  CourseDetail,
  CourseStudentProgress,
  CourseSummary,
  EnrollmentWithProgress,
  LessonDetail,
  ManagedUser,
  MyCourseProgress,
  Paginated,
  QuizForStaff,
  QuizForStudent,
  StoredAttempt,
} from './types';

/**
 * Every read the pages need, in one place.
 *
 * Public data is read without a token, everything else as the signed-in user.
 * Nothing is kept between requests, so a visitor never sees old data, or data that
 * was prepared for somebody else.
 */

const query = (params: Record<string, string | number | undefined>) => {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
};

// ---------------------------------------------------------------- courses ----

export const listCourses = (params: { page?: number; q?: string } = {}) =>
  apiFetch<Paginated<CourseSummary>>(`/courses${query({ page: params.page, q: params.q })}`, { auth: false });

export const getCourse = (idOrSlug: string) =>
  apiFetchOptional<{ data: CourseDetail }>(`/courses/${idOrSlug}`, { auth: false }).then(
    (response) => response?.data ?? null
  );

/** Admin / Content Manager get every course; an Instructor gets their own. */
export const listStaffCourses = () =>
  apiFetch<{ data: CourseSummary[] }>('/courses/mine').then((response) => response.data);

export const getCourseStudentProgress = (idOrSlug: string) =>
  apiFetchOptional<{ data: CourseStudentProgress }>(`/courses/${idOrSlug}/progress`).then(
    (response) => response?.data ?? null
  );

export const getMyCourseProgress = (idOrSlug: string) =>
  apiFetchOptional<{ data: MyCourseProgress }>(`/courses/${idOrSlug}/my-progress`).then(
    (response) => response?.data ?? null
  );

// ---------------------------------------------------------------- lessons ----

export const getLesson = (lessonId: string) =>
  apiFetchOptional<{ data: LessonDetail }>(`/lessons/${lessonId}`).then(
    (response) => response?.data ?? null
  );

// ------------------------------------------------------------ enrollments ----

export const listMyEnrollments = () =>
  apiFetch<{ data: EnrollmentWithProgress[] }>('/enrollments/me').then(
    (response) => response.data
  );

// ------------------------------------------------------------------ quizzes ----

/** Students receive the questions without the answer key; staff receive it. */
export const getQuizForStudent = (courseId: string) =>
  apiFetchOptional<{ data: QuizForStudent | null }>(`/courses/${courseId}/quiz`).then(
    (response) => response?.data ?? null
  );

export const getQuizForStaff = (courseId: string) =>
  apiFetchOptional<{ data: QuizForStaff | null }>(`/courses/${courseId}/quiz`).then(
    (response) => response?.data ?? null
  );

export const listMyAttempts = () =>
  apiFetch<{ data: StoredAttempt[] }>('/quiz-attempts/me').then((response) => response.data);

export const listCourseAttempts = (courseId: string) =>
  apiFetchOptional<{ data: StoredAttempt[] }>(`/quiz-attempts/course/${courseId}`).then(
    (response) => response?.data ?? []
  );

// ------------------------------------------------------------------- blog ----

export const listPublishedPosts = (params: { page?: number } = {}) =>
  apiFetch<Paginated<BlogPostSummary>>(`/blog-posts${query({ page: params.page })}`, { auth: false });

export const getPublishedPost = (idOrSlug: string) =>
  apiFetchOptional<{ data: BlogPostDetail }>(`/blog-posts/${idOrSlug}`, { auth: false }).then(
    (response) => response?.data ?? null
  );

/** The editor list - drafts included. Admin sees all posts, a CM sees their own. */
export const listEditablePosts = () =>
  apiFetch<{ data: BlogPostSummary[] }>('/blog-posts/mine').then((response) => response.data);

export const getPostForEditor = (idOrSlug: string) =>
  apiFetchOptional<{ data: BlogPostDetail }>(`/blog-posts/editor/${idOrSlug}`).then(
    (response) => response?.data ?? null
  );

// ------------------------------------------------------------ admin panel ----

export const getAdminStats = () =>
  apiFetch<{ data: AdminStats }>('/admin-panel/stats').then((response) => response.data);

export const listUsers = (search?: string) =>
  apiFetch<{ data: ManagedUser[] }>(`/admin-panel/users${query({ q: search })}`).then(
    (response) => response.data
  );
