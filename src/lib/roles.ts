/** The four LMS roles, the same values as the Role enum in prisma/schema.prisma. */
export const ROLES = {
  ADMIN: 'admin',
  CONTENT_MANAGER: 'content_manager',
  INSTRUCTOR: 'instructor',
  STUDENT: 'student',
} as const;

export type Role = (typeof ROLES)[keyof typeof ROLES];

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Admin',
  content_manager: 'Content Manager',
  instructor: 'Instructor',
  student: 'Student',
};

export const STAFF_ROLES: Role[] = [ROLES.ADMIN, ROLES.CONTENT_MANAGER, ROLES.INSTRUCTOR];
export const BLOG_ROLES: Role[] = [ROLES.ADMIN, ROLES.CONTENT_MANAGER];

/** Roles a visitor may pick on the sign-up form (the API enforces this too). */
export const SIGNUP_ROLES: Role[] = [ROLES.STUDENT, ROLES.INSTRUCTOR];

export const isStaff = (role?: Role | null) => !!role && STAFF_ROLES.includes(role);
export const canManageBlog = (role?: Role | null) => !!role && BLOG_ROLES.includes(role);
export const isAdmin = (role?: Role | null) => role === ROLES.ADMIN;
export const isStudent = (role?: Role | null) => role === ROLES.STUDENT;

/** Where "Dashboard" takes each role. */
export const homePathFor = (role?: Role | null): string => {
  if (role === ROLES.ADMIN) return '/admin';
  if (role === ROLES.CONTENT_MANAGER || role === ROLES.INSTRUCTOR) return '/manage';
  if (role === ROLES.STUDENT) return '/my-courses';
  return '/courses';
};
