// GET / POST / DELETE /api/admin/links: gestão dos links curtos próprios (/r/<slug>) no painel /admin.
import {
  ADMIN_COOKIE_NAME,
  deriveSigningSecret,
  isSameOriginRequest,
  parseCookie,
  verifySessionToken,
} from '../../src/lib/analytics/crypto.ts';
import {
  deleteShortLink,
  listShortLinks,
  sanitizeShortLinkInput,
  saveShortLink,
} from '../../src/lib/analytics/links.ts';
import { createNetlifyBlobStore, type BlobStoreAdapter } from '../../src/lib/analytics/store.ts';

declare const Netlify: { env: { get(name: string): string | undefined } };

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });

export async function handleAdminLinksRequest(
  request: Request,
  storeOverride?: BlobStoreAdapter,
  nowMs = Date.now(),
): Promise<Response> {
  const configuredPassword = typeof Netlify !== 'undefined' ? Netlify.env.get('ANALYTICS_ADMIN_PASSWORD')?.trim() : undefined;
  const explicitSecret = typeof Netlify !== 'undefined' ? Netlify.env.get('ANALYTICS_SECRET')?.trim() : undefined;
  const signingSecret = await deriveSigningSecret(explicitSecret, configuredPassword);
  if (!configuredPassword || !signingSecret) {
    return json({ error: 'nao_configurado' }, 503);
  }

  const token = parseCookie(request.headers.get('cookie'), ADMIN_COOKIE_NAME);
  if (!(await verifySessionToken(token, signingSecret, nowMs))) {
    return json({ error: 'nao_autorizado' }, 401);
  }

  if (request.method === 'GET') {
    try {
      const store = storeOverride ?? (await createNetlifyBlobStore());
      const links = await listShortLinks(store);
      return json({ links });
    } catch {
      return json({ error: 'leitura' }, 500);
    }
  }

  if (!isSameOriginRequest(request)) {
    return json({ error: 'origem' }, 403);
  }

  if (request.method === 'POST') {
    const body = await request.json().catch(() => null);
    const parsed = sanitizeShortLinkInput(body, nowMs);
    if ('error' in parsed) {
      return json({ error: parsed.error }, 422);
    }
    try {
      const store = storeOverride ?? (await createNetlifyBlobStore());
      await saveShortLink(store, parsed.link);
      return json({ ok: true, link: parsed.link });
    } catch {
      return json({ error: 'gravacao' }, 500);
    }
  }

  if (request.method === 'DELETE') {
    const url = new URL(request.url);
    const slug = url.searchParams.get('slug') ?? '';
    try {
      const store = storeOverride ?? (await createNetlifyBlobStore());
      const deleted = await deleteShortLink(store, slug);
      if (!deleted) return json({ error: 'apelido_invalido' }, 422);
      return json({ ok: true });
    } catch {
      return json({ error: 'exclusao' }, 500);
    }
  }

  return json({ error: 'metodo' }, 405);
}

export default async (request: Request) => handleAdminLinksRequest(request);

export const config = {
  path: '/api/admin/links',
  method: ['GET', 'POST', 'DELETE'],
  rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
