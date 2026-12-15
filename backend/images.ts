import { createHash, randomUUID } from 'node:crypto';

import { db } from './db';

/** Mirrored in frontend/lib/cover.ts for instant feedback in the form. */
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

const TYPES = [
  { ext: 'png', mime: 'image/png', matches: (b: Buffer) => b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' },
  { ext: 'jpg', mime: 'image/jpeg', matches: (b: Buffer) => b.subarray(0, 3).toString('hex') === 'ffd8ff' },
  {
    ext: 'webp',
    mime: 'image/webp',
    matches: (b: Buffer) => b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP',
  },
];
type ImageType = (typeof TYPES)[number];

/** The type according to the file's own bytes: its name and Content-Type are only claims. */
export const detectImageType = (bytes: Buffer): ImageType | null => TYPES.find((type) => type.matches(bytes)) ?? null;

const cloudinary = () => {
  const value = process.env.CLOUDINARY_URL?.trim();
  if (!value) return null;
  const [, apiKey, secret, cloud] = value.match(/^cloudinary:\/\/([^:]+):([^@]+)@([\w-]+)/) ?? [];
  if (!cloud) throw new Error('CLOUDINARY_URL must look like cloudinary://<key>:<secret>@<cloud name>');
  return { apiKey, secret, cloud };
};

/** Cloudinary's request signature: sorted parameters plus the secret, as SHA-1. */
export const signCloudinary = (params: Record<string, string>, secret: string) =>
  createHash('sha1')
    .update(Object.keys(params).sort().map((name) => `${name}=${params[name]}`).join('&') + secret)
    .digest('hex');

const callCloudinary = async (
  account: NonNullable<ReturnType<typeof cloudinary>>,
  action: 'upload' | 'destroy',
  fields: Record<string, string>,
  file?: Blob
) => {
  const params = { ...fields, timestamp: String(Math.floor(Date.now() / 1000)) };
  const form = new FormData();
  for (const [name, value] of Object.entries(params)) form.append(name, value);
  form.append('api_key', account.apiKey);
  form.append('signature', signCloudinary(params, account.secret));
  if (file) form.append('file', file);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${account.cloud}/image/${action}`, { method: 'POST', body: form });
  const result = (await response.json()) as { secure_url: string; public_id: string; error?: { message: string } };
  if (!response.ok) throw new Error(`Cloudinary ${action} failed: ${result.error?.message ?? response.status}`);
  return result;
};

/** Stores an image and returns its address plus the id needed to delete it again. */
export const storeImage = async (bytes: Buffer, type: ImageType): Promise<{ url: string; fileId: string }> => {
  const data = new Uint8Array(bytes);
  const account = cloudinary();
  if (account) {
    const result = await callCloudinary(account, 'upload', { folder: 'tanbirul-academy' }, new Blob([data], { type: type.mime }));
    return { url: result.secure_url, fileId: `cloudinary:${result.public_id}` };
  }

  const name = `cover-${randomUUID()}.${type.ext}`;
  await db().storedImage.create({ data: { name, mime: type.mime, data } });
  return { url: `/uploads/${name}`, fileId: `db:${name}` };
};

/**
 * Deletes a stored file. A failure is only logged: the course has already been
 * saved, and a forgotten file is harmless.
 */
export const removeImage = async (fileId: string | null) => {
  if (!fileId) return;
  try {
    const [store, id] = [fileId.slice(0, fileId.indexOf(':')), fileId.slice(fileId.indexOf(':') + 1)];
    const account = cloudinary();
    if (store === 'db') await db().storedImage.deleteMany({ where: { name: id } });
    else if (account) await callCloudinary(account, 'destroy', { public_id: id });
  } catch (error) {
    console.error('Could not delete the stored image', fileId, error);
  }
};
