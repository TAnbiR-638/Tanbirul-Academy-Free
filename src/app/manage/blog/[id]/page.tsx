import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { getPostForEditor } from '@frontend/lib/data';
import { requireRole } from '@frontend/lib/session';
import { BLOG_ROLES } from '@shared/roles';
import { formatDate } from '@frontend/lib/format';
import { deleteBlogPostAction } from '@frontend/actions/blog';
import { ActionForm } from '@frontend/components/action-form';
import { BlogForm } from '@frontend/components/blog-form';
import { Badge, Card, PageHeader } from '@frontend/components/ui';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const post = await getPostForEditor(id);
  return { title: post ? `Edit ${post.title}` : 'Edit post' };
}

/**
 * Editing one post, drafts included.
 *
 * `GET /api/blog-posts/editor/:id` is the only endpoint that returns a draft, and
 * it returns one to an Admin or to the Content Manager who wrote it - nobody else.
 */
export default async function EditBlogPostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireRole(BLOG_ROLES);

  const post = await getPostForEditor(id);
  if (!post) notFound();

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Edit post"
        description={
          post.status === 'published'
            ? `Published on ${formatDate(post.publishedDate)} · visible to everyone.`
            : 'This is a draft, so nobody outside the editor can see it.'
        }
        actions={
          post.status === 'published' ? (
            <Badge tone="success">Published</Badge>
          ) : (
            <Badge tone="warning">Draft</Badge>
          )
        }
      />

      <Card className="p-6">
        <BlogForm post={post} />
      </Card>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <Link href="/manage/blog" className="text-sm font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 transition-colors">
          ← Back to all posts
        </Link>

        <ActionForm
          action={deleteBlogPostAction}
          fields={{ postId: post.id, redirectToList: 'true' }}
          submitLabel="Delete post"
          pendingLabel="Deleting…"
          variant="danger"
          confirm={`Delete "${post.title}"? This cannot be undone.`}
        />
      </div>
    </div>
  );
}
