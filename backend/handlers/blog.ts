import { ROLES } from '@shared/roles';
import { canManagePost } from '../auth';
import { db, type Account } from '../db';
import { POST as include, postDetail, postSummary } from '../dto';
import { forbidden, notFound, ok, type Handler } from '../http';
import { optionalText, paging, text, trimmed, webLink } from '../rules';
import { saveWithSlug } from '../slug';

const readTitle = (value: unknown) => text(value, 'A post title', { min: 3, max: 160 });
const readBody = (value: unknown) => text(value, 'A post body', { max: 100000 });
const readExcerpt = (value: unknown) => optionalText(value, 'The excerpt', 300);
const readCoverLink = (value: unknown) => webLink(value, 'The cover link');
const slugTaken = (exceptId = '') => async (slug: string) =>
  (await db().blogPost.count({ where: { slug, NOT: { id: exceptId } } })) > 0;

const findPost = async (idOrSlug: string) => {
  const post = await db().blogPost.findFirst({ where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] }, include });
  if (!post) throw notFound('Post not found');
  return post;
};

const findManagedPost = async (user: Account, idOrSlug: string) => {
  const post = await findPost(idOrSlug);
  if (!canManagePost(user, post)) throw forbidden('You can only manage your own posts');
  return post;
};

/** The public blog. Drafts are filtered out here, so they never leave the server. */
export const list: Handler = async ({ query }) => {
  const { page, pageSize, skip, take } = paging(query, 9);
  const where = { status: 'published' as const };
  const [posts, total] = await Promise.all([
    db().blogPost.findMany({ where, include, orderBy: [{ publishedDate: 'desc' }, { id: 'asc' }], skip, take }),
    db().blogPost.count({ where }),
  ]);
  return { body: { data: posts.map(postSummary), meta: { page, pageSize, total, pageCount: Math.ceil(total / pageSize) } } };
};

export const read: Handler = async ({ params }) => {
  const post = await findPost(params.id);
  if (post.status !== 'published') throw notFound('Post not found');
  return ok(postDetail(post));
};

/** The editor's list, drafts included: all posts for an Admin, their own for a Content Manager. */
export const mine: Handler = async ({ user }) => {
  const posts = await db().blogPost.findMany({
    where: user.role === ROLES.ADMIN ? {} : { authorId: user.id },
    include,
    orderBy: { updatedAt: 'desc' },
    take: 200,
  });
  return ok(posts.map(postSummary));
};

export const readForEditor: Handler = async ({ user, params }) => ok(postDetail(await findManagedPost(user, params.id)));

export const create: Handler = async ({ user, body }) => {
  const published = body.status === 'published';
  const title = readTitle(body.title);
  const data = {
    title,
    body: readBody(body.body),
    excerpt: readExcerpt(body.excerpt),
    coverImageUrl: readCoverLink(body.coverImageUrl),
    status: published ? ('published' as const) : ('draft' as const),
    publishedDate: published ? new Date() : null,
    authorId: user.id,
  };
  const post = await saveWithSlug(title, slugTaken(), (slug) =>
    db().blogPost.create({ data: { ...data, slug }, include })
  );
  return ok(postDetail(post), 201);
};

export const update: Handler = async ({ user, params, body }) => {
  const post = await findManagedPost(user, params.id);
  const title = trimmed(body.title) ? readTitle(body.title) : post.title;
  const status = body.status === 'published' || body.status === 'draft' ? body.status : post.status;

  // A field that was not sent stays as it is.
  const data = {
    title,
    status,
    // The first publish sets the date; unpublishing keeps it, so publishing again
    // does not move the post to the top.
    publishedDate: post.publishedDate ?? (status === 'published' ? new Date() : null),
    ...(trimmed(body.body) && { body: readBody(body.body) }),
    ...(body.excerpt !== undefined && { excerpt: readExcerpt(body.excerpt) }),
    ...(body.coverImageUrl !== undefined && { coverImageUrl: readCoverLink(body.coverImageUrl) }),
  };
  const save = (slug: string) => db().blogPost.update({ where: { id: post.id }, data: { ...data, slug }, include });
  const updated = title === post.title ? await save(post.slug) : await saveWithSlug(title, slugTaken(post.id), save);
  return ok(postDetail(updated));
};

export const remove: Handler = async ({ user, params }) => {
  const post = await findManagedPost(user, params.id);
  await db().blogPost.delete({ where: { id: post.id } });
  return ok({ id: post.id, deleted: true });
};
