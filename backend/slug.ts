import { isDuplicate } from './db';

/** `/courses/mine` and `/blog-posts/mine` are routes, so no record may take that slug. */
const RESERVED = ['mine'];

export const slugify = (title: string) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s-]+/g, '-')
    .replace(/^-|-$/g, '') || 'untitled';

/**
 * Saves a record under the first free slug: `title`, `title-2`, `title-3`...
 * The unique index decides, so two people saving the same title at the same
 * moment still end up with different addresses.
 */
export const saveWithSlug = async <T>(
  title: string,
  isTaken: (slug: string) => Promise<boolean>,
  save: (slug: string) => Promise<T>
): Promise<T> => {
  const base = slugify(title);
  for (let n = RESERVED.includes(base) ? 2 : 1; ; n += 1) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (await isTaken(slug)) continue;
    try {
      return await save(slug);
    } catch (error) {
      if (!isDuplicate(error)) throw error;
    }
  }
};
