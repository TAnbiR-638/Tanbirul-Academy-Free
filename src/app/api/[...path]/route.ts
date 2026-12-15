import { MAX_UPLOAD_BYTES } from '@backend/images';
import { handleApi, visitorIp } from '@backend/router';

const fail = (status: number, message: string) => Response.json({ data: null, error: { status, message } }, { status });

const readBody = async (request: Request): Promise<unknown> => {
  if (request.headers.get('content-type')?.startsWith('multipart/form-data')) return request.formData();
  const text = await request.text();
  return text ? JSON.parse(text) : undefined;
};

/**
 * The HTTP address of the API. The site's own pages call the same code directly
 * (frontend/lib/api.ts). Only the Authorization header signs a request in here, never the
 * cookie, so another website cannot make a visitor's browser act for them.
 */
const handle = async (request: Request) => {
  // Refused before reading it; the exact image limit is checked with the file.
  if (Number(request.headers.get('content-length')) > MAX_UPLOAD_BYTES + 512 * 1024) {
    return fail(413, 'The request is too large');
  }

  let body: unknown;
  try {
    body = await readBody(request);
  } catch {
    return fail(400, 'The request body could not be read');
  }

  const url = new URL(request.url);
  const reply = await handleApi({
    method: request.method,
    path: url.pathname.replace(/^\/api/, '') + url.search,
    body,
    token: request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1] ?? null,
    ip: visitorIp(request.headers),
  });
  return Response.json(reply.body, { status: reply.status });
};

export { handle as GET, handle as POST, handle as PUT, handle as DELETE };
