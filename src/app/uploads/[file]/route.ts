import { db } from '@/server/db';

/** Serves the covers that are kept in the database (no Cloudinary configured). */
export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  const isName = /^[\w-]+\.(png|jpg|webp)$/.test(file);
  const image = isName ? await db().storedImage.findUnique({ where: { name: file } }) : null;
  if (!image) return new Response('Not found', { status: 404 });

  return new Response(image.data, {
    headers: {
      'Content-Type': image.mime,
      'X-Content-Type-Options': 'nosniff',
      // Every upload gets a new name, so a name never changes its content.
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}
