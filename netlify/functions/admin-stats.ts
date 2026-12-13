// GET /api/admin/stats: retorna as métricas agregadas (JSON ou CSV) para o painel /admin autenticado.
// Compacta automaticamente dias fechados em `daily/YYYY-MM-DD.json` e descarta sais antigos.
import { buildDashboardPayload, dashboardToCsv } from '../../src/lib/analytics/aggregate.ts';
import {
  ADMIN_COOKIE_NAME,
  deriveSigningSecret,
  parseCookie,
  verifySessionToken,
} from '../../src/lib/analytics/crypto.ts';
import { getLocalDateAndHour } from '../../src/lib/analytics/parser.ts';
import {
  createNetlifyBlobStore,
  loadAnalyticsRange,
  type BlobStoreAdapter,
} from '../../src/lib/analytics/store.ts';
import type { RangeKey } from '../../src/lib/analytics/types.ts';

declare const Netlify: { env: { get(name: string): string | undefined } };

const VALID_RANGES = new Set<RangeKey>(['today', '7d', '30d', '90d']);

const BASE_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...BASE_HEADERS },
  });

export async function handleAdminStatsRequest(
  request: Request,
  storeOverride?: BlobStoreAdapter,
  nowMs = Date.now(),
): Promise<Response> {
  if (request.method !== 'GET') return json({ error: 'metodo' }, 405);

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

  const url = new URL(request.url);
  const rawRange = url.searchParams.get('range') ?? '30d';
  const range: RangeKey = VALID_RANGES.has(rawRange as RangeKey) ? (rawRange as RangeKey) : '30d';
  const format = url.searchParams.get('format') === 'csv' ? 'csv' : 'json';

  try {
    const store = storeOverride ?? (await createNetlifyBlobStore());
    const { date: today } = getLocalDateAndHour(nowMs);
    const { currentDays, previousDays, rawToday } = await loadAnalyticsRange(store, range, today);
    const payload = buildDashboardPayload({ range, currentDays, previousDays, rawToday, nowMs });

    if (format === 'csv') {
      const csv = dashboardToCsv(payload);
      return new Response(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="sitio-trafego-${range}-${today}.csv"`,
          ...BASE_HEADERS,
        },
      });
    }

    return json(payload);
  } catch {
    return json({ error: 'leitura' }, 500);
  }
}

export default async (request: Request) => handleAdminStatsRequest(request);

export const config = {
  path: '/api/admin/stats',
  method: ['GET'],
  rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
