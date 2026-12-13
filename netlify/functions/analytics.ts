// POST /api/analytics: coletor first-party cookieless.
// - Sem cookies, sem localStorage, sem fingerprinting, sem gravar IP.
// - Visitante único do dia via HMAC-SHA256 com sal aleatório que gira e é apagado todo dia.
// - Ignora bots e também visitas do próprio dono enquanto conectado no /admin.
import {
  ADMIN_COOKIE_NAME,
  deriveSigningSecret,
  extractClientIp,
  hashDailyVisitor,
  isSameOriginRequest,
  parseCookie,
  verifySessionToken,
} from '../../src/lib/analytics/crypto.ts';
import {
  classifyReferrer,
  getLocalDateAndHour,
  isBotUserAgent,
  parseUserAgent,
  sanitizeClientPayload,
  sanitizeGeo,
} from '../../src/lib/analytics/parser.ts';
import {
  appendRawEvent,
  createNetlifyBlobStore,
  getOrCreateDailySalt,
  type BlobStoreAdapter,
} from '../../src/lib/analytics/store.ts';
import type { RawAnalyticsEvent } from '../../src/lib/analytics/types.ts';

declare const Netlify: { env: { get(name: string): string | undefined } };

export interface AnalyticsContext {
  ip?: string;
  geo?: {
    country?: { code?: string };
    subdivision?: { code?: string; name?: string };
    city?: string;
  };
}

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
};

const noContent = () => new Response(null, { status: 204, headers: NO_STORE_HEADERS });

const errorJson = (code: string, status: number) =>
  new Response(JSON.stringify({ error: code }), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...NO_STORE_HEADERS },
  });

const MAX_BODY_BYTES = 2048;

export async function handleAnalyticsRequest(
  request: Request,
  context: AnalyticsContext = {},
  storeOverride?: BlobStoreAdapter,
  nowMs = Date.now(),
): Promise<Response> {
  if (request.method !== 'POST') return errorJson('metodo', 405);
  if (!isSameOriginRequest(request)) return errorJson('origem', 403);

  const userAgent = request.headers.get('user-agent') ?? '';
  if (isBotUserAgent(userAgent)) return noContent();

  // Ignora acessos do próprio dono enquanto autenticado no painel /admin
  const adminPassword = typeof Netlify !== 'undefined' ? Netlify.env.get('ANALYTICS_ADMIN_PASSWORD') : undefined;
  const explicitSecret = typeof Netlify !== 'undefined' ? Netlify.env.get('ANALYTICS_SECRET') : undefined;
  const signingSecret = await deriveSigningSecret(explicitSecret, adminPassword);
  const adminToken = parseCookie(request.headers.get('cookie'), ADMIN_COOKIE_NAME);
  if (await verifySessionToken(adminToken, signingSecret, nowMs)) {
    return noContent();
  }

  const rawBody = await request.text().catch(() => '');
  if (!rawBody || rawBody.length > MAX_BODY_BYTES) return errorJson('payload', 422);

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawBody);
  } catch {
    return errorJson('payload', 422);
  }

  const payload = sanitizeClientPayload(parsedBody);
  if (!payload) return errorJson('payload', 422);

  const store = storeOverride ?? (await createNetlifyBlobStore());
  const { date, hour } = getLocalDateAndHour(nowMs);
  const dailySalt = await getOrCreateDailySalt(store, date);
  const reqUrl = new URL(request.url);
  const ip = extractClientIp(request, context.ip);
  const visitorHash = await hashDailyVisitor(dailySalt, ip, userAgent, reqUrl.hostname);

  const event: RawAnalyticsEvent = {
    t: nowMs,
    d: date,
    h: hour,
    v: visitorHash,
    k: payload.kind,
    p: payload.path,
  };

  if (payload.kind === 'pv') {
    const refInfo = classifyReferrer(payload.referrer, reqUrl.hostname, payload.utm?.source);
    const uaInfo = parseUserAgent(userAgent, payload.viewportWidth);
    const geo = sanitizeGeo(context.geo);

    event.ref = refInfo.source;
    if (refInfo.host) event.refHost = refInfo.host;
    if (payload.utm) event.utm = payload.utm;
    event.dev = uaInfo.device;
    event.br = uaInfo.browser;
    event.os = uaInfo.os;
    if (geo) event.geo = geo;
  } else if (payload.kind === 'ev') {
    event.en = payload.eventName;
    if (payload.eventPlace) event.ep = payload.eventPlace;
  } else if (payload.kind === 'eng') {
    if (payload.activeSeconds) event.sec = payload.activeSeconds;
    if (payload.scrollDepth) event.sd = payload.scrollDepth;
    if (payload.maxSection) event.ms = payload.maxSection;
  }

  try {
    await appendRawEvent(store, event);
    return noContent();
  } catch {
    return errorJson('armazenamento', 503);
  }
}

export default async (request: Request, context: AnalyticsContext) => handleAnalyticsRequest(request, context);

export const config = {
  path: '/api/analytics',
  method: ['POST'],
  rateLimit: { windowLimit: 120, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
