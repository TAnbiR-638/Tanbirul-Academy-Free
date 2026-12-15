import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { listCourses } from '@frontend/lib/data';
import { CourseCard } from '@frontend/components/course-card';
import { Pagination } from '@frontend/components/pagination';
import { Button, EmptyState, PageHeader } from '@frontend/components/ui';

export const metadata: Metadata = { title: 'Courses' };

/** The public catalogue. Search and paging are plain GET form parameters. */
export default async function CoursesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const { q, page: pageParam } = await searchParams;
  const page = Math.max(1, Number(pageParam) || 1);

  const { data: courses, meta } = await listCourses({ page, q });
  // Past the end (an old link, or items were deleted): go to the last page instead.
  if (meta.pageCount > 0 && page > meta.pageCount) redirect(`/courses?${new URLSearchParams({ ...(q ? { q } : {}), page: String(meta.pageCount) })}`);

  return (
    <div>
      <PageHeader
        title="Course Catalogue"
        description="Browse everything published on Tanbirul Academy. Sign in as a student to enroll."
      />

      {/* Search bar */}
      <form className="mb-8 flex flex-wrap items-center gap-3" role="search">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-400 dark:text-slate-500">
            🔍
          </span>
          <input
            type="search"
            name="q"
            defaultValue={q ?? ''}
            placeholder="Search by title or description…"
            aria-label="Search courses"
            className="field pl-9"
          />
        </div>
        <Button type="submit" variant="secondary">
          Search
        </Button>
        {q ? (
          <a href="/courses" className="text-sm text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition-colors">
            Clear ✕
          </a>
        ) : null}
      </form>

      {q ? (
        <p className="mb-5 text-sm text-slate-500 dark:text-slate-400">
          Showing results for <span className="font-semibold text-slate-800 dark:text-slate-200">"{q}"</span>
          {' '}— {meta.total} course{meta.total !== 1 ? 's' : ''} found.
        </p>
      ) : null}

      {courses.length === 0 ? (
        <EmptyState
          title={q ? `No courses match "${q}"` : 'No courses published yet'}
          description={q ? 'Try a different search term.' : 'Check back soon.'}
        />
      ) : (
        <>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {courses.map((course) => (
              <CourseCard key={course.id} course={course} href={`/courses/${course.slug}`} />
            ))}
          </div>

          <Pagination page={meta.page} pageCount={meta.pageCount} basePath="/courses" params={{ q }} />
        </>
      )}
    </div>
  );
}
