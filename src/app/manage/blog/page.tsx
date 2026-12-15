import type { Metadata } from 'next';
import Link from 'next/link';

import { listEditablePosts } from '@frontend/lib/data';
import { requireRole } from '@frontend/lib/session';
import { BLOG_ROLES, ROLES } from '@shared/roles';
import { formatDate } from '@frontend/lib/format';
import { setBlogStatusAction, deleteBlogPostAction } from '@frontend/actions/blog';
import { ActionForm } from '@frontend/components/action-form';
import { Badge, EmptyState, LinkButton, PageHeader } from '@frontend/components/ui';

export const metadata: Metadata = { title: 'Blog editor' };

/**
 * The blog editor list - drafts included. Only Admin and Content Manager get here.
 */
export default async function ManageBlogPage() {
  const user = await requireRole(BLOG_ROLES);
  const posts = await listEditablePosts();

  const drafts = posts.filter((post) => post.status === 'draft').length;

  return (
    <div>
      <PageHeader
        title="Blog Editor"
        description={
          user.role === ROLES.ADMIN
            ? `Every post on the platform · ${drafts} in draft.`
            : `Your posts · ${drafts} in draft.`
        }
        actions={<LinkButton href="/manage/blog/new">+ Write a post</LinkButton>}
      />

      {posts.length === 0 ? (
        <EmptyState
          title="No posts yet"
          description="Write your first post. It stays a draft until you publish it."
          action={<LinkButton href="/manage/blog/new">Write a post</LinkButton>}
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[48rem] text-left text-sm">
              <thead
                className="text-xs font-semibold tracking-wider uppercase bg-gradient-to-br from-brand-50 to-brand-100 dark:from-slate-900/80 dark:to-brand-950/30 text-brand-700 dark:text-brand-400"
              >
                <tr>
                  <th className="px-5 py-3.5 font-semibold">Post</th>
                  <th className="px-5 py-3.5 font-semibold">Status</th>
                  <th className="px-5 py-3.5 font-semibold">Published</th>
                  <th className="px-5 py-3.5 font-semibold text-right">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {posts.map((post) => (
                  <tr key={post.id} className="align-middle transition-colors hover:bg-brand-50/20 dark:hover:bg-slate-800/50">
                    <td className="px-5 py-4">
                      <Link
                        href={`/manage/blog/${post.id}`}
                        className="font-semibold text-slate-900 dark:text-white transition-colors hover:text-brand-700 dark:hover:text-brand-400"
                        style={{ fontFamily: 'Space Grotesk, sans-serif' }}
                      >
                        {post.title}
                      </Link>
                      <p className="mt-0.5 text-xs text-slate-400 dark:text-slate-500">
                        {post.author ? post.author.fullName || post.author.username : 'Unknown author'}
                      </p>
                    </td>

                    <td className="px-5 py-4">
                      {post.status === 'published' ? (
                        <Badge tone="success">Published</Badge>
                      ) : (
                        <Badge tone="warning">Draft</Badge>
                      )}
                    </td>

                    <td className="px-5 py-4 text-slate-600 dark:text-slate-300">{formatDate(post.publishedDate)}</td>

                    <td className="px-5 py-4">
                      <div className="flex flex-wrap justify-end gap-2">
                        <LinkButton href={`/manage/blog/${post.id}`} variant="secondary" size="sm">
                          Edit
                        </LinkButton>

                        <ActionForm
                          action={setBlogStatusAction}
                          fields={{
                            postId: post.id,
                            status: post.status === 'published' ? 'draft' : 'published',
                          }}
                          submitLabel={post.status === 'published' ? 'Unpublish' : 'Publish'}
                          pendingLabel="Working…"
                          variant={post.status === 'published' ? 'secondary' : 'primary'}
                        />

                        {post.status === 'published' ? (
                          <LinkButton href={`/blog/${post.slug}`} variant="ghost" size="sm">
                            View ↗
                          </LinkButton>
                        ) : null}

                        <ActionForm
                          action={deleteBlogPostAction}
                          fields={{ postId: post.id }}
                          submitLabel="Delete"
                          pendingLabel="Deleting…"
                          variant="danger"
                          confirm={`Delete "${post.title}"? This cannot be undone.`}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="border-t border-slate-100 dark:border-slate-800 px-5 py-3">
            <p className="text-xs text-slate-400 dark:text-slate-500">{posts.length} post{posts.length !== 1 ? 's' : ''}</p>
          </div>
        </div>
      )}
    </div>
  );
}
