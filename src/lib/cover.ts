/**
 * Cover upload limits, mirrored from src/server/images.ts. They give instant feedback
 * in the form; the server enforces them.
 */
export const COVER_MAX_BYTES = 2 * 1024 * 1024;
export const COVER_TYPES = ['image/png', 'image/jpeg', 'image/webp'];

/** A human readable problem with the picked file, or null when it is fine. */
export const coverProblem = (file: File): string | null => {
  if (!COVER_TYPES.includes(file.type)) return 'The cover must be a PNG, JPG or WebP image';
  if (file.size > COVER_MAX_BYTES) return 'The cover image must be 2 MB or smaller';
  return null;
};
