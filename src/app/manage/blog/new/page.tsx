import type { Metadata } from 'next';

import { requireRole } from '@/lib/session';
import { BLOG_ROLES } from '@/lib/roles';
import { BlogForm } from '@/components/blog-form';
import { Card, PageHeader } from '@/components/ui';

export const metadata: Metadata = { title: 'Write a post' };

export default async function NewBlogPostPage() {
  await requireRole(BLOG_ROLES);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Write a post"
        description="Save it as a draft while you work on it, then publish when it is ready."
      />

      <Card className="p-6">
        <BlogForm />
      </Card>
    </div>
  );
}
