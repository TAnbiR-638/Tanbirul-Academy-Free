'use server';

import { redirect } from 'next/navigation';

import { ApiError, apiFetch, refreshPages } from '@frontend/lib/api';
import { requireRole } from '@frontend/lib/session';
import { BLOG_ROLES } from '@shared/roles';
import type { ActionState, BlogPostDetail, BlogStatus } from '@frontend/lib/types';

const asString = (value: FormDataEntryValue | null) => (typeof value === 'string' ? value.trim() : '');

const failure = (error: unknown, fallback: string): ActionState => ({
  ok: false,
  message: error instanceof ApiError ? error.message : fallback,
});

/** Drafts are the default, so a mistyped status never publishes something early. */
const asStatus = (value: FormDataEntryValue | null): BlogStatus =>
  value === 'published' ? 'published' : 'draft';

/**
 * Blog mutations are limited to Admin and Content Manager. A Content Manager may
 * only edit their own posts - the API enforces that; this action only fails fast
 * on the role so the user gets a redirect instead of a 403.
 */
export async function createBlogPostAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole(BLOG_ROLES);

  const title = asString(formData.get('title'));
  const body = asString(formData.get('body'));

  if (!title) return { ok: false, message: 'A post title is required' };
  if (!body) return { ok: false, message: 'The post body cannot be empty' };

  let created: BlogPostDetail;
  try {
    const response = await apiFetch<{ data: BlogPostDetail }>('/blog-posts', {
      method: 'POST',
      body: {
        title,
        body,
        excerpt: asString(formData.get('excerpt')),
        coverImageUrl: asString(formData.get('coverImageUrl')),
        status: asStatus(formData.get('status')),
      },
    });
    created = response.data;
  } catch (error) {
    return failure(error, 'Could not create the post');
  }

  refreshPages();
  redirect(`/manage/blog/${created.id}`);
}

export async function updateBlogPostAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole(BLOG_ROLES);

  const postId = asString(formData.get('postId'));
  const title = asString(formData.get('title'));
  const body = asString(formData.get('body'));

  if (!postId) return { ok: false, message: 'Missing post reference' };
  if (!title) return { ok: false, message: 'A post title is required' };
  if (!body) return { ok: false, message: 'The post body cannot be empty' };

  const status = asStatus(formData.get('status'));

  try {
    await apiFetch(`/blog-posts/${postId}`, {
      method: 'PUT',
      body: {
        title,
        body,
        excerpt: asString(formData.get('excerpt')),
        coverImageUrl: asString(formData.get('coverImageUrl')),
        status,
      },
    });
  } catch (error) {
    return failure(error, 'Could not save the post');
  }

  refreshPages();
  return {
    ok: true,
    message: status === 'published' ? 'Post saved and published' : 'Draft saved',
  };
}

/** The publish / unpublish buttons in the editor list - a one-field update. */
export async function setBlogStatusAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole(BLOG_ROLES);

  const postId = asString(formData.get('postId'));
  if (!postId) return { ok: false, message: 'Missing post reference' };

  const status = asStatus(formData.get('status'));

  try {
    await apiFetch(`/blog-posts/${postId}`, { method: 'PUT', body: { status } });
  } catch (error) {
    return failure(error, 'Could not change the post status');
  }

  refreshPages();
  return {
    ok: true,
    message: status === 'published' ? 'Post published' : 'Post moved back to draft',
  };
}

export async function deleteBlogPostAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await requireRole(BLOG_ROLES);

  const postId = asString(formData.get('postId'));
  if (!postId) return { ok: false, message: 'Missing post reference' };

  try {
    await apiFetch(`/blog-posts/${postId}`, { method: 'DELETE' });
  } catch (error) {
    return failure(error, 'Could not delete the post');
  }

  refreshPages();

  // Deleting from the editor page has nowhere to go back to.
  if (asString(formData.get('redirectToList')) === 'true') {
    redirect('/manage/blog');
  }

  return { ok: true, message: 'Post deleted' };
}
