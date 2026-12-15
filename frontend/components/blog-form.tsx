'use client';

import { useActionState } from 'react';

import { createBlogPostAction, updateBlogPostAction } from '@frontend/actions/blog';
import type { BlogPostDetail } from '@frontend/lib/types';
import { Alert, Field } from './ui';
import { SubmitButton } from './submit-button';

/**
 * Write or edit a blog post. "Save as draft" and "Publish" are two submit buttons
 * on the same form, each carrying its own `status` value, so the writer never has
 * to remember to flip a dropdown before saving. Draft is the first button, which
 * is also what a keyboard Enter submits.
 */
export function BlogForm({ post }: { post?: BlogPostDetail }) {
  const [state, formAction] = useActionState(post ? updateBlogPostAction : createBlogPostAction, null);

  return (
    <form action={formAction} className="space-y-4">
      {post ? <input type="hidden" name="postId" value={post.id} /> : null}

      <Field label="Title" htmlFor="title">
        <input
          id="title"
          name="title"
          className="field"
          defaultValue={post?.title ?? ''}
          placeholder="e.g. How to get the most out of your first course"
          required
        />
      </Field>

      <Field label="Excerpt" htmlFor="excerpt" hint="One or two lines shown on the blog list.">
        <textarea
          id="excerpt"
          name="excerpt"
          className="field min-h-20"
          defaultValue={post?.excerpt ?? ''}
          maxLength={300}
        />
      </Field>

      <Field label="Cover image URL" htmlFor="coverImageUrl" hint="Optional.">
        <input
          id="coverImageUrl"
          name="coverImageUrl"
          type="url"
          className="field"
          defaultValue={post?.coverImageUrl ?? ''}
          placeholder="https://…"
        />
      </Field>

      <Field label="Post" htmlFor="body" hint="Plain text. Leave a blank line between paragraphs.">
        <textarea
          id="body"
          name="body"
          className="field min-h-64"
          defaultValue={post?.body ?? ''}
          required
        />
      </Field>

      {state ? <Alert tone={state.ok ? 'success' : 'error'}>{state.message}</Alert> : null}

      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton name="status" value="draft" variant="secondary" pendingLabel="Saving…">
          Save as draft
        </SubmitButton>

        <SubmitButton name="status" value="published" pendingLabel="Publishing…">
          {post?.status === 'published' ? 'Save and keep published' : 'Publish now'}
        </SubmitButton>
      </div>

      <p className="text-xs text-slate-500">
        Drafts are invisible to the public — only Admins and Content Managers can see them.
      </p>
    </form>
  );
}
