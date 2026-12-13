// node --test tests/  (npm test). Sem rede: usa MemoryBlobStore com semântica idêntica ao Netlify Blobs.
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import {
  aggregateRawEvents,
  buildDashboardPayload,
  dashboardToCsv,
} from '../src/lib/analytics/aggregate.ts';
import {
  ADMIN_COOKIE_NAME,
  createSessionToken,
  deriveSigningSecret,
  hashDailyVisitor,
  verifyAdminPassword,
  verifySessionToken,
} from '../src/lib/analytics/crypto.ts';
import {
  classifyReferrer,
  getLocalDateAndHour,
  isBotUserAgent,
  normalizePathname,
  parseUserAgent,
  sanitizeClientPayload,
} from '../src/lib/analytics/parser.ts';
import {
  compactClosedDays,
  getOrCreateDailySalt,
  loadAnalyticsRange,
  MemoryBlobStore,
} from '../src/lib/analytics/store.ts';
import { handleAdminAuthRequest } from '../netlify/functions/admin-auth.ts';
import { handleAdminLinksRequest } from '../netlify/functions/admin-links.ts';
import { handleAdminStatsRequest } from '../netlify/functions/admin-stats.ts';
import { handleAnalyticsRequest } from '../netlify/functions/analytics.ts';
import { handleShortLinkRequest } from '../netlify/functions/shortlink.ts';
import { sanitizeShortLinkInput, sanitizeSlug } from '../src/lib/analytics/links.ts';

const prevNetlify = globalThis.Netlify;
afterEach(() => {
  globalThis.Netlify = prevNetlify;
});

const setEnv = (vars) => {
  globalThis.Netlify = {
    env: {
      get: (name) => vars[name],
    },
  };
};

const REAL_UA_MOBILE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1';
const REAL_UA_INSTAGRAM =
  'Mozilla/5.0 (Linux; Android 14; SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36 Instagram 345.0.0';

/* -------------------------------------------------------------------------- */
/* Parsing, classificação e filtro de bots                                    */
/* -------------------------------------------------------------------------- */

test('filtra bots, crawlers, IAs e user-agents vazios', () => {
  assert.equal(isBotUserAgent(''), true);
  assert.equal(isBotUserAgent('Googlebot/2.1 (+http://www.google.com/bot.html)'), true);
  assert.equal(isBotUserAgent('Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2)'), true);
  assert.equal(isBotUserAgent('ClaudeBot/1.0'), true);
  assert.equal(isBotUserAgent('WhatsApp/2.24.1 N'), true);
  assert.equal(isBotUserAgent('Mozilla/5.0 HeadlessChrome/130.0.0.0'), true);
  assert.equal(isBotUserAgent(REAL_UA_MOBILE), false);
  assert.equal(isBotUserAgent(REAL_UA_INSTAGRAM), false);
});

test('identifica dispositivo, navegador (inclusive Instagram) e sistema operacional', () => {
  assert.deepEqual(parseUserAgent(REAL_UA_MOBILE, 390), { device: 'mobile', browser: 'Safari', os: 'iOS' });
  assert.deepEqual(parseUserAgent(REAL_UA_INSTAGRAM, 412), { device: 'mobile', browser: 'Instagram', os: 'Android' });
  assert.deepEqual(
    parseUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
      1440,
    ),
    { device: 'desktop', browser: 'Edge', os: 'Windows' },
  );
});

test('classifica origens de tráfego (Instagram, Google, ChatGPT, UTM e direto)', () => {
  assert.deepEqual(classifyReferrer('https://l.instagram.com/', 'sitiorecantodosamigos.com.br'), {
    source: 'Instagram',
    host: 'l.instagram.com',
  });
  assert.deepEqual(classifyReferrer('https://www.google.com.br/search?q=sitio', 'sitiorecantodosamigos.com.br'), {
    source: 'Google',
    host: 'google.com.br',
  });
  assert.deepEqual(classifyReferrer('https://chatgpt.com/', 'sitiorecantodosamigos.com.br'), {
    source: 'ChatGPT',
    host: 'chatgpt.com',
  });
  assert.deepEqual(classifyReferrer('https://sitiorecantodosamigos.com.br/sobre/', 'sitiorecantodosamigos.com.br'), {
    source: 'Direto / Link compartilhado',
  });
  assert.deepEqual(classifyReferrer('', 'sitiorecantodosamigos.com.br', 'whatsapp'), {
    source: 'WhatsApp',
  });
});

test('normaliza caminhos permitidos e agrupa rotas desconhecidas em /404', () => {
  assert.equal(normalizePathname('/'), '/');
  assert.equal(normalizePathname('/sobre'), '/sobre/');
  assert.equal(normalizePathname('/CONTATO/?utm_source=ig#topo'), '/contato/');
  assert.equal(normalizePathname('/privacidade/'), '/privacidade/');
  assert.equal(normalizePathname('/qualquer-url-com-email@teste.com'), '/404');
});

test('valida e limita o payload do cliente', () => {
  assert.equal(sanitizeClientPayload(null), null);
  assert.equal(sanitizeClientPayload({ k: 'ev', p: '/', en: 'evento_invalido' }), null);
  assert.equal(sanitizeClientPayload({ k: 'eng', p: '/', sec: 0, sd: 0 }), null);

  const valid = sanitizeClientPayload({
    k: 'eng',
    p: '/',
    sec: 99999,
    sd: 150,
    ms: 'galeria',
  });
  assert.deepEqual(valid, {
    kind: 'eng',
    path: '/',
    activeSeconds: 1800,
    scrollDepth: 100,
    maxSection: 'galeria',
  });
});

/* -------------------------------------------------------------------------- */
/* Privacidade: sal diário rotativo, descarte e criptografia de sessão        */
/* -------------------------------------------------------------------------- */

test('sal diário gira por data, limpa sais vencidos e muda o hash entre dias', async () => {
  const store = new MemoryBlobStore();
  const saltDay1 = await getOrCreateDailySalt(store, '2026-12-12');
  const saltDay1Again = await getOrCreateDailySalt(store, '2026-12-12');
  assert.equal(saltDay1, saltDay1Again);

  const hashDay1 = await hashDailyVisitor(saltDay1, '187.10.20.30', REAL_UA_MOBILE, 'sitiorecantodosamigos.com.br');
  assert.equal(hashDay1.length, 16);

  const saltDay2 = await getOrCreateDailySalt(store, '2026-12-13');
  assert.notEqual(saltDay1, saltDay2);
  // Sal do dia anterior foi removido automaticamente
  assert.equal(await store.getText('salts/2026-12-12'), null);

  const hashDay2 = await hashDailyVisitor(saltDay2, '187.10.20.30', REAL_UA_MOBILE, 'sitiorecantodosamigos.com.br');
  assert.notEqual(hashDay1, hashDay2);
});

test('token de sessão assinado expira corretamente e recusa adulteração', async () => {
  assert.equal(await verifyAdminPassword('segredo-forte', 'segredo-forte'), true);
  assert.equal(await verifyAdminPassword('errada', 'segredo-forte'), false);

  const secret = await deriveSigningSecret(undefined, 'segredo-forte');
  assert.ok(secret);
  const now = Date.UTC(2026, 11, 13, 15, 0, 0);
  const token = await createSessionToken(secret, 3600, now);
  assert.equal(await verifySessionToken(token, secret, now + 1000), true);
  assert.equal(await verifySessionToken(token, secret, now + 3700_000), false);
  assert.equal(await verifySessionToken(`${token}x`, secret, now + 1000), false);
});

/* -------------------------------------------------------------------------- */
/* Agregação, funil, compactação de dias fechados e CSV                       */
/* -------------------------------------------------------------------------- */

test('agrega funil monotônico da home, conversões WhatsApp e compacta dias fechados sem guardar hashes', async () => {
  const store = new MemoryBlobStore();
  setEnv({});

  // Dia fechado: 2026-12-12 14:30 BRT (17:30 UTC)
  const day1Ms = Date.UTC(2026, 11, 12, 17, 30, 0);
  const { date: d1 } = getLocalDateAndHour(day1Ms);
  assert.equal(d1, '2026-12-12');

  const sendHit = (body, { ip = '200.1.2.3', ua = REAL_UA_MOBILE, geo, ms = day1Ms } = {}) =>
    handleAnalyticsRequest(
      new Request('https://sitiorecantodosamigos.com.br/api/analytics', {
        method: 'POST',
        headers: {
          origin: 'https://sitiorecantodosamigos.com.br',
          'user-agent': ua,
          'content-type': 'application/json',
        },
        body: JSON.stringify(body),
      }),
      { ip, geo },
      store,
      ms,
    );

  const geoVitoria = { country: { code: 'BR' }, subdivision: { code: 'ES' }, city: 'Vitória' };
  const geoBh = { country: { code: 'BR' }, subdivision: { code: 'MG' }, city: 'Belo Horizonte' };

  // Visitante 1 (Vitória, Instagram): abre home, rola até galeria e clica em Day use no WhatsApp
  assert.equal((await sendHit({ k: 'pv', p: '/', ref: 'https://l.instagram.com/', vw: 390 }, { geo: geoVitoria })).status, 204);
  assert.equal((await sendHit({ k: 'eng', p: '/', sec: 85, sd: 72, ms: 'galeria' }, { ms: day1Ms + 40_000 })).status, 204);
  assert.equal(
    (await sendHit({ k: 'ev', p: '/', en: 'whatsapp_click', ep: 'modality_day_use' }, { ms: day1Ms + 45_000 })).status,
    204,
  );

  // Visitante 2 (BH, Google): abre home + sobre, sem clicar no WhatsApp
  assert.equal(
    (await sendHit({ k: 'pv', p: '/', ref: 'https://www.google.com.br/', vw: 1440 }, { ip: '189.9.9.9', ua: REAL_UA_INSTAGRAM, geo: geoBh })).status,
    204,
  );
  assert.equal(
    (await sendHit({ k: 'pv', p: '/sobre/', vw: 1440 }, { ip: '189.9.9.9', ua: REAL_UA_INSTAGRAM, ms: day1Ms + 10_000 })).status,
    204,
  );

  // Garantia de privacidade: nenhum IP cru aparece em qualquer valor salvo no Blobs
  for (const rawValue of store.data.values()) {
    assert.equal(rawValue.includes('200.1.2.3'), false);
    assert.equal(rawValue.includes('189.9.9.9'), false);
  }

  // Dia seguinte: 2026-12-13 — compacta dia 12 automaticamente ao consultar o intervalo
  const compacted = await compactClosedDays(store, '2026-12-13');
  assert.equal(compacted, 1);

  // Blobs brutos e sal do dia fechado foram apagados
  assert.equal((await store.listKeys('raw/2026-12-12/')).length, 0);
  assert.equal(await store.getText('salts/2026-12-12'), null);

  // Resumo compactado existe e não guarda hashes de visitante
  const summary = await store.getJSON('daily/2026-12-12.json');
  assert.ok(summary);
  assert.equal(summary.uniqueVisitors, 2);
  assert.equal(summary.pageviews, 3);
  assert.equal(summary.whatsappClicks, 1);
  assert.equal(summary.convertedVisitors, 1);
  assert.equal(summary.funnel.dia, 2);
  assert.equal(summary.funnel.galeria, 1);
  assert.equal(summary.funnel.chegar, 0);
  assert.equal(summary.cities['Vitória — ES'], 1);
  assert.equal(summary.cities['Belo Horizonte — MG'], 1);

  const rangeData = await loadAnalyticsRange(store, '7d', '2026-12-13');
  const dashboard = buildDashboardPayload({
    range: '7d',
    ...rangeData,
    nowMs: Date.UTC(2026, 11, 13, 18, 0, 0),
  });
  assert.equal(dashboard.kpis.uniqueVisitors, 2);
  assert.equal(dashboard.kpis.conversionRate, 50);
  assert.equal(dashboard.whatsappPlaces[0]?.label, 'Modalidade: Day use');

  const csv = dashboardToCsv(dashboard);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('Modalidade: Day use'));
});

/* -------------------------------------------------------------------------- */
/* Segurança das funções: origem, bot, admin logado ignorado e /api/admin/*   */
/* -------------------------------------------------------------------------- */

test('funções protegem /admin, ignoram visitas do próprio dono logado e exportam JSON/CSV', async () => {
  const store = new MemoryBlobStore();
  const nowMs = Date.UTC(2026, 11, 13, 18, 0, 0);

  // Sem senha configurada -> 503
  setEnv({});
  const unconf = await handleAdminAuthRequest(
    new Request('https://sitiorecantodosamigos.com.br/api/admin/auth', { method: 'GET' }),
    nowMs,
  );
  assert.deepEqual(await unconf.json(), { authenticated: false, configured: false });

  // Configura senha
  setEnv({ ANALYTICS_ADMIN_PASSWORD: 'minha-senha-super-segura' });

  // Senha errada -> 401
  const badLogin = await handleAdminAuthRequest(
    new Request('https://sitiorecantodosamigos.com.br/api/admin/auth', {
      method: 'POST',
      headers: { origin: 'https://sitiorecantodosamigos.com.br', 'content-type': 'application/json' },
      body: JSON.stringify({ password: 'errada' }),
    }),
    nowMs,
  );
  assert.equal(badLogin.status, 401);

  // Origem externa -> 403
  const badOrigin = await handleAnalyticsRequest(
    new Request('https://sitiorecantodosamigos.com.br/api/analytics', {
      method: 'POST',
      headers: { origin: 'https://outro.example', 'user-agent': REAL_UA_MOBILE },
      body: JSON.stringify({ k: 'pv', p: '/' }),
    }),
    {},
    store,
    nowMs,
  );
  assert.equal(badOrigin.status, 403);

  // Login válido emite cookie HttpOnly + SameSite=Strict + Path=/api + Secure
  const okLogin = await handleAdminAuthRequest(
    new Request('https://sitiorecantodosamigos.com.br/api/admin/auth', {
      method: 'POST',
      headers: { origin: 'https://sitiorecantodosamigos.com.br', 'content-type': 'application/json' },
      body: JSON.stringify({ password: 'minha-senha-super-segura', remember: true }),
    }),
    nowMs,
  );
  assert.equal(okLogin.status, 200);
  const setCookie = okLogin.headers.get('set-cookie') ?? '';
  assert.ok(setCookie.includes(`${ADMIN_COOKIE_NAME}=`));
  assert.ok(setCookie.includes('HttpOnly'));
  assert.ok(setCookie.includes('SameSite=Strict'));
  assert.ok(setCookie.includes('Path=/api'));
  assert.ok(setCookie.includes('Secure'));

  const cookiePair = setCookie.split(';')[0];

  // Visita com o cookie do admin logado é ignorada silenciosamente (não polui métricas!)
  const ownerVisit = await handleAnalyticsRequest(
    new Request('https://sitiorecantodosamigos.com.br/api/analytics', {
      method: 'POST',
      headers: {
        origin: 'https://sitiorecantodosamigos.com.br',
        'user-agent': REAL_UA_MOBILE,
        cookie: cookiePair,
      },
      body: JSON.stringify({ k: 'pv', p: '/' }),
    }),
    { ip: '177.1.2.3' },
    store,
    nowMs,
  );
  assert.equal(ownerVisit.status, 204);
  assert.equal(store.data.size, 0);

  // /api/admin/stats sem cookie -> 401
  const statsUnauth = await handleAdminStatsRequest(
    new Request('https://sitiorecantodosamigos.com.br/api/admin/stats?range=today'),
    store,
    nowMs,
  );
  assert.equal(statsUnauth.status, 401);

  // /api/admin/stats autenticado -> 200 JSON e CSV com noindex/no-store
  const statsJson = await handleAdminStatsRequest(
    new Request('https://sitiorecantodosamigos.com.br/api/admin/stats?range=today', {
      headers: { cookie: cookiePair },
    }),
    store,
    nowMs,
  );
  assert.equal(statsJson.status, 200);
  assert.equal(statsJson.headers.get('cache-control'), 'no-store');
  assert.equal(statsJson.headers.get('x-robots-tag'), 'noindex, nofollow');
  const payload = await statsJson.json();
  assert.equal(payload.range, 'today');
  assert.equal(payload.series.length, 24);

  const statsCsv = await handleAdminStatsRequest(
    new Request('https://sitiorecantodosamigos.com.br/api/admin/stats?range=today&format=csv', {
      headers: { cookie: cookiePair },
    }),
    store,
    nowMs,
  );
  assert.equal(statsCsv.status, 200);
  assert.ok((statsCsv.headers.get('content-type') ?? '').includes('text/csv'));

  // Logout limpa o cookie
  const logout = await handleAdminAuthRequest(
    new Request('https://sitiorecantodosamigos.com.br/api/admin/auth', {
      method: 'DELETE',
      headers: { origin: 'https://sitiorecantodosamigos.com.br', cookie: cookiePair },
    }),
    nowMs,
  );
  assert.equal(logout.status, 200);
  assert.ok((logout.headers.get('set-cookie') ?? '').includes('Max-Age=0'));
});

test('aggregateRawEvents conta perfis de origem/dispositivo uma única vez por visitante', () => {
  const summary = aggregateRawEvents('2026-12-13', [
    { t: 1000, d: '2026-12-13', h: 10, v: 'aaaa1111bbbb2222', k: 'pv', p: '/', ref: 'Instagram', dev: 'mobile', br: 'Instagram', os: 'Android' },
    { t: 2000, d: '2026-12-13', h: 10, v: 'aaaa1111bbbb2222', k: 'pv', p: '/sobre/', ref: 'Direto / Link compartilhado', dev: 'mobile', br: 'Instagram', os: 'Android' },
    { t: 3000, d: '2026-12-13', h: 10, v: 'aaaa1111bbbb2222', k: 'ev', p: '/sobre/', en: 'whatsapp_click', ep: 'pagina_sobre' },
  ]);
  assert.equal(summary.uniqueVisitors, 1);
  assert.equal(summary.pageviews, 2);
  assert.equal(summary.referrers.Instagram, 1);
  assert.equal(summary.referrers['Direto / Link compartilhado'], undefined);
  assert.equal(summary.devices.mobile, 1);
  assert.equal(summary.whatsappClicks, 1);
  assert.equal(summary.whatsappPlaces.pagina_sobre, 1);
});

/* -------------------------------------------------------------------------- */
/* Links curtos próprios (/r/:slug e /api/admin/links)                        */
/* -------------------------------------------------------------------------- */

test('valida slugs de links curtos e bloqueia destinos externos (sem open redirect)', () => {
  assert.equal(sanitizeSlug('Bio do IG!'), 'bio-do-ig');
  assert.equal(sanitizeSlug('a'), null);
  assert.equal(sanitizeSlug('../admin'), 'admin');

  const ok = sanitizeShortLinkInput({
    slug: 'bio',
    target: '/sobre',
    source: 'Instagram',
    medium: 'bio',
    campaign: 'perfil oficial',
  });
  assert.ok('link' in ok);
  assert.equal(ok.link.slug, 'bio');
  assert.equal(ok.link.target, '/sobre/');
  assert.equal(ok.link.source, 'instagram');
  assert.equal(ok.link.campaign, 'perfil_oficial');

  const openRedirect = sanitizeShortLinkInput({
    slug: 'evil',
    target: 'https://malicioso.example/',
    source: 'instagram',
  });
  assert.ok('error' in openRedirect);

  const adminTarget = sanitizeShortLinkInput({
    slug: 'adm',
    target: '/admin/',
    source: 'instagram',
  });
  assert.ok('error' in adminTarget);
});

test('CRUD autenticado de links curtos e redirecionamento /r/:slug com fallback seguro', async () => {
  const store = new MemoryBlobStore();
  const nowMs = Date.UTC(2026, 11, 13, 20, 0, 0);
  setEnv({ ANALYTICS_ADMIN_PASSWORD: 'senha-forte-links' });

  // Sem login -> 401
  const unauth = await handleAdminLinksRequest(
    new Request('https://sitiorecantodosamigos.com.br/api/admin/links', { method: 'GET' }),
    store,
    nowMs,
  );
  assert.equal(unauth.status, 401);

  // Autentica
  const login = await handleAdminAuthRequest(
    new Request('https://sitiorecantodosamigos.com.br/api/admin/auth', {
      method: 'POST',
      headers: { origin: 'https://sitiorecantodosamigos.com.br', 'content-type': 'application/json' },
      body: JSON.stringify({ password: 'senha-forte-links' }),
    }),
    nowMs,
  );
  const cookiePair = (login.headers.get('set-cookie') ?? '').split(';')[0];

  // Cria link curto /r/bio
  const created = await handleAdminLinksRequest(
    new Request('https://sitiorecantodosamigos.com.br/api/admin/links', {
      method: 'POST',
      headers: {
        origin: 'https://sitiorecantodosamigos.com.br',
        'content-type': 'application/json',
        cookie: cookiePair,
      },
      body: JSON.stringify({
        slug: 'bio',
        target: '/',
        source: 'instagram',
        medium: 'bio',
        campaign: 'perfil_oficial',
      }),
    }),
    store,
    nowMs,
  );
  assert.equal(created.status, 200);

  // Lista links curtos
  const listed = await handleAdminLinksRequest(
    new Request('https://sitiorecantodosamigos.com.br/api/admin/links', {
      method: 'GET',
      headers: { cookie: cookiePair },
    }),
    store,
    nowMs,
  );
  assert.equal(listed.status, 200);
  const { links } = await listed.json();
  assert.equal(links.length, 1);
  assert.equal(links[0].slug, 'bio');

  // Redirecionamento público /r/bio -> 302 com UTM e noindex/no-store
  const hit = await handleShortLinkRequest(
    new Request('https://sitiorecantodosamigos.com.br/r/bio', { method: 'GET' }),
    store,
  );
  assert.equal(hit.status, 302);
  assert.equal(
    hit.headers.get('location'),
    'https://sitiorecantodosamigos.com.br/?utm_source=instagram&utm_medium=bio&utm_campaign=perfil_oficial',
  );
  assert.equal(hit.headers.get('cache-control'), 'no-store');
  assert.equal(hit.headers.get('x-robots-tag'), 'noindex, nofollow');

  // Slug inexistente cai com segurança para a home (nunca 404 morto)
  const missing = await handleShortLinkRequest(
    new Request('https://sitiorecantodosamigos.com.br/r/nao-existe', { method: 'GET' }),
    store,
  );
  assert.equal(missing.status, 302);
  assert.equal(missing.headers.get('location'), 'https://sitiorecantodosamigos.com.br/');

  // Exclusão autenticada remove o link
  const removed = await handleAdminLinksRequest(
    new Request('https://sitiorecantodosamigos.com.br/api/admin/links?slug=bio', {
      method: 'DELETE',
      headers: { origin: 'https://sitiorecantodosamigos.com.br', cookie: cookiePair },
    }),
    store,
    nowMs,
  );
  assert.equal(removed.status, 200);

  const afterDelete = await handleShortLinkRequest(
    new Request('https://sitiorecantodosamigos.com.br/r/bio', { method: 'GET' }),
    store,
  );
  assert.equal(afterDelete.headers.get('location'), 'https://sitiorecantodosamigos.com.br/');
});
