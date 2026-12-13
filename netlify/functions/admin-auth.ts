// GET / POST / DELETE /api/admin/auth: autenticação do painel /admin por senha em variável de ambiente.
// Cookie HttpOnly + SameSite=Strict + Path=/api (nunca emitido para visitantes públicos).
import {
  ADMIN_COOKIE_NAME,
  buildClearSessionCookie,
  buildSessionCookie,
  createSessionToken,
  deriveSigningSecret,
  isSameOriginRequest,
  isSecureRequest,
  parseCookie,
  verifyAdminPassword,
  verifySessionToken,
} from '../../src/lib/analytics/crypto.ts';

declare const Netlify: { env: { get(name: string): string | undefined } };

const SESSION_SHORT_SECONDS = 60 * 60 * 24; // 24 horas
const SESSION_LONG_SECONDS = 60 * 60 * 24 * 7; // 7 dias

const json = (body: unknown, status = 200, extraHeaders: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Robots-Tag': 'noindex, nofollow',
      ...extraHeaders,
    },
  });

export async function handleAdminAuthRequest(request: Request, nowMs = Date.now()): Promise<Response> {
  const configuredPassword = typeof Netlify !== 'undefined' ? Netlify.env.get('ANALYTICS_ADMIN_PASSWORD')?.trim() : undefined;
  const explicitSecret = typeof Netlify !== 'undefined' ? Netlify.env.get('ANALYTICS_SECRET')?.trim() : undefined;
  const signingSecret = await deriveSigningSecret(explicitSecret, configuredPassword);
  const configured = Boolean(configuredPassword && signingSecret);
  const secure = isSecureRequest(request);

  if (request.method === 'GET') {
    const token = parseCookie(request.headers.get('cookie'), ADMIN_COOKIE_NAME);
    const authenticated = configured && (await verifySessionToken(token, signingSecret, nowMs));
    return json({ authenticated, configured });
  }

  if (!isSameOriginRequest(request)) {
    return json({ error: 'origem' }, 403);
  }

  if (request.method === 'DELETE') {
    return json({ ok: true, authenticated: false }, 200, {
      'Set-Cookie': buildClearSessionCookie(secure),
    });
  }

  if (request.method !== 'POST') {
    return json({ error: 'metodo' }, 405);
  }

  if (!configured || !configuredPassword || !signingSecret) {
    return json({ error: 'nao_configurado' }, 503);
  }

  const body = (await request.json().catch(() => null)) as { password?: unknown; remember?: unknown } | null;
  const candidate = typeof body?.password === 'string' ? body.password : '';
  if (!(await verifyAdminPassword(candidate, configuredPassword))) {
    return json({ error: 'credenciais' }, 401);
  }

  const ttl = body?.remember === true ? SESSION_LONG_SECONDS : SESSION_SHORT_SECONDS;
  const token = await createSessionToken(signingSecret, ttl, nowMs);

  return json({ ok: true, authenticated: true }, 200, {
    'Set-Cookie': buildSessionCookie(token, ttl, secure),
  });
}

export default async (request: Request) => handleAdminAuthRequest(request);

export const config = {
  path: '/api/admin/auth',
  method: ['GET', 'POST', 'DELETE'],
  rateLimit: { windowLimit: 25, windowSize: 300, aggregateBy: ['ip', 'domain'] },
};
