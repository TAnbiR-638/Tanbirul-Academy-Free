import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import { listPublishedPosts } from '@frontend/lib/data';
import { formatDate } from '@frontend/lib/format';
import { Pagination } from '@frontend/components/pagination';
import { EmptyState, PageHeader } from '@frontend/components/ui';

export const metadata: Metadata = { title: 'Blog' };

export default async function BlogPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page: pageParam } = await searchParams;
  const page = Math.max(1, Number(pageParam) || 1);

  const { data: posts, meta } = await listPublishedPosts({ page });
  // Past the end (an old link, or items were deleted): go to the last page instead.
  if (meta.pageCount > 0 && page > meta.pageCount) redirect(`/blog?page=${meta.pageCount}`);

  return (
    <div>
      <PageHeader title="Blog" description="Notes, updates and study tips from the Tanbirul Academy team." />

      {posts.length === 0 ? (
        <EmptyState title="Nothing published yet" description="The first post is on its way." />
      ) : (
        <>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {posts.map((post) => (
              <article
                key={post.id}
                className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 shadow-sm transition-all hover:shadow-md hover:border-brand-200 dark:hover:border-brand-800"
              >
                {post.coverImageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={post.coverImageUrl} alt="" className="h-40 w-full object-cover transition-transform duration-500 group-hover:scale-[1.02]" loading="lazy" />
                ) : (
                  <div
                    className="h-40 w-full bg-gradient-to-br from-brand-50 to-brand-100 dark:from-slate-800 dark:to-slate-900"
                  />
                )}

                <div className="flex flex-1 flex-col p-5">
                  <p className="text-xs font-medium text-brand-600 dark:text-brand-400">
                    {formatDate(post.publishedDate)}
                  </p>
                  <h2 className="mt-2 text-base font-semibold text-slate-900 dark:text-white group-hover:text-brand-700 dark:group-hover:text-brand-300 transition-colors" style={{ fontFamily: 'Space Grotesk, sans-serif' }}>
                    <Link href={`/blog/${post.slug}`}>{post.title}</Link>
                  </h2>
                  {post.excerpt ? (
                    <p className="mt-2 flex-1 text-sm text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-3">{post.excerpt}</p>
                  ) : null}

                  <div className="mt-4 flex items-center justify-between border-t border-slate-100 dark:border-slate-800 pt-4">
                    <p className="text-xs text-slate-400 dark:text-slate-500">
                      {post.author ? `By ${post.author.fullName || post.author.username}` : 'Tanbirul Academy'}
                    </p>
                    <Link
                      href={`/blog/${post.slug}`}
                      className="text-xs font-semibold text-brand-600 dark:text-brand-400 transition-colors"
                    >
                      Read →
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>

          <Pagination page={meta.page} pageCount={meta.pageCount} basePath="/blog" />
        </>
      )}
    </div>
  );
}
