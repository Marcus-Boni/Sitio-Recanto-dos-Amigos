// GET /r/:slug — redirecionamento de link curto próprio do sítio para URL interna com UTM.
// Ex.: https://sitiorecantodosamigos.com.br/r/bio → /?utm_source=instagram&utm_medium=bio&utm_campaign=perfil_oficial
// Em seguida o coletor do site lê os UTM e limpa a barra de endereço automaticamente.
import { buildShortLinkDestination, getShortLink } from '../../src/lib/analytics/links.ts';
import { createNetlifyBlobStore, type BlobStoreAdapter } from '../../src/lib/analytics/store.ts';

const REDIRECT_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
};

const redirect = (location: string) =>
  new Response(null, {
    status: 302,
    headers: {
      Location: location,
      ...REDIRECT_HEADERS,
    },
  });

export async function handleShortLinkRequest(
  request: Request,
  storeOverride?: BlobStoreAdapter,
): Promise<Response> {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method Not Allowed', { status: 405, headers: REDIRECT_HEADERS });
  }

  const url = new URL(request.url);
  const match = url.pathname.match(/^\/r\/([^/]+)\/?$/i);
  const rawSlug = match?.[1] ? decodeURIComponent(match[1]) : '';

  if (!rawSlug) return redirect(`${url.origin}/`);

  try {
    const store = storeOverride ?? (await createNetlifyBlobStore());
    const link = await getShortLink(store, rawSlug);
    if (!link) return redirect(`${url.origin}/`);
    return redirect(buildShortLinkDestination(url.origin, link));
  } catch {
    // Em qualquer falha transitória do armazenamento, o visitante ainda chega ao site sem erro.
    return redirect(`${url.origin}/`);
  }
}

export default async (request: Request) => handleShortLinkRequest(request);

export const config = {
  path: '/r/:slug',
  method: ['GET', 'HEAD'],
  rateLimit: { windowLimit: 120, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
