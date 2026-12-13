// Dados fictícios usados APENAS no modo demonstração em localhost (quando astro dev roda sem Netlify Functions).
// Nunca é ativado nem acessível em produção.
import type { DashboardPayload, RangeKey, SeriesPoint } from '@/lib/analytics/types';
import { getLocalDateAndHour, listDateRange, shiftDate, SITE_TIMEZONE } from '@/lib/analytics/parser';

export function buildDemoDashboard(range: RangeKey, nowMs = Date.now()): DashboardPayload {
  const { date: today } = getLocalDateAndHour(nowMs);
  const span = range === 'today' ? 1 : range === '7d' ? 7 : range === '30d' ? 30 : 90;
  const from = shiftDate(today, -(span - 1));
  const dates = listDateRange(from, today);

  const scale = range === 'today' ? 1 : range === '7d' ? 6.4 : range === '30d' ? 24 : 68;
  const round = (n: number) => Math.max(1, Math.round(n));

  let series: SeriesPoint[];
  if (range === 'today') {
    const hourlyPattern = [1, 0, 0, 0, 0, 0, 1, 2, 4, 6, 8, 7, 9, 10, 8, 7, 9, 11, 13, 12, 10, 7, 4, 2];
    series = hourlyPattern.map((v, hour) => ({
      key: String(hour).padStart(2, '0'),
      label: `${String(hour).padStart(2, '0')}h`,
      visitors: v,
      pageviews: Math.round(v * 1.38),
      conversions: v >= 7 ? Math.max(1, Math.round(v * 0.22)) : v >= 4 ? 1 : 0,
    }));
  } else {
    series = dates.map((d, i) => {
      const wave = Math.sin(i * 0.65) * 0.28 + Math.cos(i * 0.27) * 0.18;
      const weekendBoost = new Date(`${d}T12:00:00Z`).getUTCDay() >= 5 ? 1.35 : 1;
      const visitors = Math.max(8, Math.round((34 + wave * 18) * weekendBoost));
      const pageviews = Math.round(visitors * 1.42);
      const conversions = Math.max(1, Math.round(visitors * 0.19));
      const [, m, day] = d.split('-');
      return { key: d, label: `${day}/${m}`, visitors, pageviews, conversions };
    });
  }

  const uniqueVisitors = series.reduce((s, p) => s + p.visitors, 0);
  const pageviews = series.reduce((s, p) => s + p.pageviews, 0);
  const whatsappClicks = series.reduce((s, p) => s + p.conversions, 0);
  const convertedVisitors = Math.min(uniqueVisitors, Math.round(whatsappClicks * 0.88));
  const conversionRate = Math.round((convertedVisitors / Math.max(1, uniqueVisitors)) * 1000) / 10;

  const homeVisitors = Math.round(uniqueVisitors * 0.94);
  const funnelCounts = [1, 0.84, 0.72, 0.64, 0.56, 0.44, 0.34];
  const funnelSteps = [
    ['dia', 'Um dia no sítio'],
    ['avaliacoes', 'Avaliações'],
    ['casa', 'A casa'],
    ['tem', 'O que tem'],
    ['galeria', 'Galeria de fotos'],
    ['chegar', 'Como chegar'],
    ['rodape', 'Fechamento e modalidades'],
  ] as const;

  const makeRanked = (rows: readonly [string, string, number][]) => {
    const total = rows.reduce((s, [, , c]) => s + c, 0);
    return rows.map(([key, label, count]) => ({
      key,
      label,
      count,
      share: Math.round((count / Math.max(1, total)) * 1000) / 10,
    }));
  };

  return {
    range,
    timezone: SITE_TIMEZONE,
    from,
    to: today,
    generatedAt: nowMs,
    activeNow: 3,
    demo: true,
    kpis: {
      uniqueVisitors,
      pageviews,
      whatsappClicks,
      convertedVisitors,
      conversionRate,
      engagementRate: 68.4,
      avgActiveSeconds: 104,
      avgScrollDepth: 66,
      totalEvents: round(whatsappClicks * 2.3),
    },
    previousKpis: {
      uniqueVisitors: Math.round(uniqueVisitors * 0.87),
      pageviews: Math.round(pageviews * 0.85),
      whatsappClicks: Math.round(whatsappClicks * 0.82),
      convertedVisitors: Math.round(convertedVisitors * 0.82),
      conversionRate: Math.max(0, Math.round((conversionRate - 1.4) * 10) / 10),
      engagementRate: 64.1,
      avgActiveSeconds: 92,
      avgScrollDepth: 61,
      totalEvents: round(whatsappClicks * 1.9),
    },
    deltas: {
      uniqueVisitors: 14.9,
      pageviews: 17.6,
      whatsappClicks: 22.0,
      conversionRate: 1.4,
    },
    series,
    funnel: [
      ...funnelSteps.map(([key, label], idx) => {
        const visitors = Math.round(homeVisitors * funnelCounts[idx]!);
        return { key, label, visitors, rate: Math.round((visitors / Math.max(1, homeVisitors)) * 1000) / 10 };
      }),
      {
        key: 'whatsapp',
        label: 'Clicou no WhatsApp',
        visitors: convertedVisitors,
        rate: Math.round((convertedVisitors / Math.max(1, homeVisitors)) * 1000) / 10,
      },
    ],
    pages: makeRanked([
      ['/', 'Página inicial', Math.round(pageviews * 0.83)],
      ['/sobre/', 'Sobre o sítio', Math.round(pageviews * 0.09)],
      ['/contato/', 'Contato e como chegar', Math.round(pageviews * 0.06)],
      ['/privacidade/', 'Política de privacidade', Math.max(1, Math.round(pageviews * 0.02))],
    ]),
    referrers: makeRanked([
      ['Instagram', 'Instagram', round(38 * scale)],
      ['Direto / Link compartilhado', 'Direto / Link compartilhado', round(31 * scale)],
      ['Google', 'Google', round(22 * scale)],
      ['WhatsApp', 'WhatsApp', round(14 * scale)],
      ['ChatGPT', 'ChatGPT', round(4 * scale)],
      ['Facebook', 'Facebook', round(3 * scale)],
    ]),
    utmCampaigns: makeRanked([
      ['bio_instagram (instagram)', 'bio_instagram (instagram)', round(18 * scale)],
      ['status_fim_de_semana (whatsapp)', 'status_fim_de_semana (whatsapp)', round(11 * scale)],
      ['perfil_google (google)', 'perfil_google (google)', round(9 * scale)],
    ]),
    whatsappPlaces: makeRanked([
      ['hero', 'Topo (Hero)', Math.max(1, Math.round(whatsappClicks * 0.27))],
      ['modality_day_use', 'Modalidade: Day use', Math.max(1, Math.round(whatsappClicks * 0.22))],
      ['modality_pernoite', 'Modalidade: Pernoite / fim de semana', Math.max(1, Math.round(whatsappClicks * 0.16))],
      ['float', 'Botão flutuante (celular)', Math.max(1, Math.round(whatsappClicks * 0.13))],
      ['finale', 'Fechamento principal', Math.max(1, Math.round(whatsappClicks * 0.1))],
      ['location', 'Seção Como chegar', Math.max(1, Math.round(whatsappClicks * 0.06))],
      ['modality_eventos', 'Modalidade: Eventos', Math.max(1, Math.round(whatsappClicks * 0.06))],
    ]),
    events: makeRanked([
      ['whatsapp_click', 'Clique no WhatsApp', whatsappClicks],
      ['gallery_open', 'Foto ampliada na galeria', round(whatsappClicks * 0.72)],
      ['route_preset', 'Rota de ponto pronto', round(whatsappClicks * 0.34)],
      ['route_gps', 'Rota da minha casa (GPS)', round(whatsappClicks * 0.21)],
      ['maps_click', 'Abrir no Google Maps', round(whatsappClicks * 0.14)],
      ['instagram_click', 'Abrir Instagram', round(whatsappClicks * 0.11)],
      ['reviews_click', 'Ver avaliações no Google', round(whatsappClicks * 0.09)],
    ]),
    routePresets: makeRanked([
      ['vitoria', 'Vitória (Centro)', round(11 * scale)],
      ['vila-velha', 'Vila Velha (Centro)', round(9 * scale)],
      ['guarapari', 'Guarapari (Centro)', round(6 * scale)],
      ['aeroporto', 'Aeroporto de Vitória', round(4 * scale)],
    ]),
    devices: makeRanked([
      ['mobile', 'Celular', Math.round(uniqueVisitors * 0.78)],
      ['desktop', 'Computador', Math.round(uniqueVisitors * 0.19)],
      ['tablet', 'Tablet', Math.max(1, Math.round(uniqueVisitors * 0.03))],
    ]),
    browsers: makeRanked([
      ['Chrome', 'Chrome', Math.round(uniqueVisitors * 0.48)],
      ['Instagram', 'Instagram', Math.round(uniqueVisitors * 0.24)],
      ['Safari', 'Safari', Math.round(uniqueVisitors * 0.21)],
      ['Samsung Internet', 'Samsung Internet', Math.max(1, Math.round(uniqueVisitors * 0.05))],
      ['Edge', 'Edge', Math.max(1, Math.round(uniqueVisitors * 0.02))],
    ]),
    os: makeRanked([
      ['Android', 'Android', Math.round(uniqueVisitors * 0.56)],
      ['iOS', 'iOS', Math.round(uniqueVisitors * 0.26)],
      ['Windows', 'Windows', Math.round(uniqueVisitors * 0.14)],
      ['macOS', 'macOS', Math.max(1, Math.round(uniqueVisitors * 0.04))],
    ]),
    cities: makeRanked([
      ['Vitória — ES', 'Vitória — ES', round(31 * scale)],
      ['Vila Velha — ES', 'Vila Velha — ES', round(26 * scale)],
      ['Guarapari — ES', 'Guarapari — ES', round(19 * scale)],
      ['Serra — ES', 'Serra — ES', round(11 * scale)],
      ['Belo Horizonte — MG', 'Belo Horizonte — MG', round(8 * scale)],
      ['Cariacica — ES', 'Cariacica — ES', round(7 * scale)],
      ['Rio de Janeiro — RJ', 'Rio de Janeiro — RJ', round(4 * scale)],
    ]),
    regions: makeRanked([
      ['ES', 'ES', round(94 * scale)],
      ['MG', 'MG', round(11 * scale)],
      ['RJ', 'RJ', round(6 * scale)],
      ['SP', 'SP', round(3 * scale)],
    ]),
    countries: makeRanked([
      ['BR', 'Brasil', Math.round(uniqueVisitors * 0.98)],
      ['PT', 'Portugal', Math.max(1, Math.round(uniqueVisitors * 0.02))],
    ]),
    recent: [
      {
        at: nowMs - 2 * 60_000,
        kind: 'ev',
        path: '/',
        label: 'Clique no WhatsApp',
        detail: 'Modalidade: Day use',
        source: 'Instagram',
        city: 'Vitória — ES',
        device: 'mobile',
      },
      {
        at: nowMs - 4 * 60_000,
        kind: 'ev',
        path: '/',
        label: 'Rota de ponto pronto',
        detail: 'Vila Velha (Centro)',
        source: 'Google',
        city: 'Vila Velha — ES',
        device: 'mobile',
      },
      {
        at: nowMs - 8 * 60_000,
        kind: 'pv',
        path: '/',
        label: 'Página inicial',
        source: 'Direto / Link compartilhado',
        city: 'Guarapari — ES',
        device: 'mobile',
      },
      {
        at: nowMs - 14 * 60_000,
        kind: 'ev',
        path: '/',
        label: 'Foto ampliada na galeria',
        detail: 'Foto 4',
        source: 'Instagram',
        city: 'Belo Horizonte — MG',
        device: 'desktop',
      },
      {
        at: nowMs - 22 * 60_000,
        kind: 'ev',
        path: '/',
        label: 'Clique no WhatsApp',
        detail: 'Topo (Hero)',
        source: 'Google',
        city: 'Serra — ES',
        device: 'mobile',
      },
    ],
  };
}
