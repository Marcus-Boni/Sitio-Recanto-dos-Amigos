// Agregação pura de eventos em resumos diários e payload do painel /admin.
import {
  EVENT_LABELS,
  LANDING_SECTIONS,
  PAGE_LABELS,
  PLACEMENT_LABELS,
  SECTION_LABELS,
  type CountMap,
  type DailySummary,
  type DashboardPayload,
  type FunnelStep,
  type HourlyBucket,
  type KpiDeltas,
  type KpiSummary,
  type LandingSection,
  type RangeKey,
  type RankedItem,
  type RawAnalyticsEvent,
  type RecentActivityItem,
  type SeriesPoint,
  type TrackEventName,
} from './types.ts';
import { SITE_TIMEZONE } from './parser.ts';

function emptyFunnel(): Record<LandingSection, number> {
  return {
    dia: 0,
    avaliacoes: 0,
    casa: 0,
    tem: 0,
    galeria: 0,
    chegar: 0,
    rodape: 0,
  };
}

function emptyHourly(): HourlyBucket[] {
  return Array.from({ length: 24 }, () => ({ pageviews: 0, visitors: 0, conversions: 0 }));
}

export function createEmptyDailySummary(date: string): DailySummary {
  return {
    date,
    pageviews: 0,
    uniqueVisitors: 0,
    engagedVisitors: 0,
    convertedVisitors: 0,
    whatsappClicks: 0,
    totalEvents: 0,
    durationSum: 0,
    durationCount: 0,
    scrollSum: 0,
    scrollCount: 0,
    hourly: emptyHourly(),
    pages: {},
    referrers: {},
    utmSources: {},
    utmCampaigns: {},
    events: {},
    whatsappPlaces: {},
    routePresets: {},
    devices: {},
    browsers: {},
    os: {},
    countries: {},
    regions: {},
    cities: {},
    funnel: emptyFunnel(),
    homeVisitors: 0,
  };
}

function inc(map: CountMap, key: string | undefined, by = 1): void {
  if (!key) return;
  map[key] = (map[key] ?? 0) + by;
}

function mergeMap(target: CountMap, source: CountMap): void {
  for (const [k, v] of Object.entries(source)) {
    if (typeof v === 'number' && v > 0) target[k] = (target[k] ?? 0) + v;
  }
}

const SECTION_INDEX = new Map<LandingSection, number>(LANDING_SECTIONS.map((s, idx) => [s, idx]));

/**
 * Agrega eventos brutos de um único dia em um `DailySummary` sem hashes de visitantes.
 * Atributos de sessão/perfil (origem, dispositivo, cidade) são contados 1 vez por visitante único do dia.
 */
export function aggregateRawEvents(date: string, rawEvents: readonly RawAnalyticsEvent[]): DailySummary {
  const summary = createEmptyDailySummary(date);
  if (rawEvents.length === 0) return summary;

  const sorted = [...rawEvents].sort((a, b) => a.t - b.t);
  const allVisitors = new Set<string>();
  const homeVisitors = new Set<string>();
  const engagedVisitors = new Set<string>();
  const convertedVisitors = new Set<string>();
  const pvCountByVisitor = new Map<string, number>();
  const profiledVisitors = new Set<string>();
  const hourlyVisitors: Array<Set<string>> = Array.from({ length: 24 }, () => new Set<string>());
  const maxSectionByVisitor = new Map<string, number>();

  for (const ev of sorted) {
    const hour = Math.max(0, Math.min(23, ev.h | 0));
    allVisitors.add(ev.v);
    hourlyVisitors[hour]!.add(ev.v);

    if (ev.k === 'pv') {
      summary.pageviews += 1;
      summary.hourly[hour]!.pageviews += 1;
      inc(summary.pages, ev.p);

      const prevCount = pvCountByVisitor.get(ev.v) ?? 0;
      pvCountByVisitor.set(ev.v, prevCount + 1);
      if (prevCount + 1 >= 2) engagedVisitors.add(ev.v);

      if (ev.p === '/') {
        homeVisitors.add(ev.v);
        if (!maxSectionByVisitor.has(ev.v)) maxSectionByVisitor.set(ev.v, 0);
      }

      if (!profiledVisitors.has(ev.v)) {
        profiledVisitors.add(ev.v);
        inc(summary.referrers, ev.ref ?? 'Direto / Link compartilhado');
        if (ev.utm?.source) inc(summary.utmSources, ev.utm.source);
        if (ev.utm?.campaign) {
          const campaignKey = ev.utm.source ? `${ev.utm.campaign} (${ev.utm.source})` : ev.utm.campaign;
          inc(summary.utmCampaigns, campaignKey);
        }
        inc(summary.devices, ev.dev ?? 'desktop');
        inc(summary.browsers, ev.br ?? 'Outro');
        inc(summary.os, ev.os ?? 'Outro');
        if (ev.geo?.cc) inc(summary.countries, ev.geo.cc);
        if (ev.geo?.rg) {
          const regionKey = ev.geo.cc && ev.geo.cc !== 'BR' ? `${ev.geo.rg} (${ev.geo.cc})` : ev.geo.rg;
          inc(summary.regions, regionKey);
        }
        if (ev.geo?.ct) {
          const cityKey = ev.geo.rg ? `${ev.geo.ct} — ${ev.geo.rg}` : ev.geo.ct;
          inc(summary.cities, cityKey);
        }
      }
    } else if (ev.k === 'ev' && ev.en) {
      summary.totalEvents += 1;
      inc(summary.events, ev.en);
      engagedVisitors.add(ev.v);

      if (ev.en === 'whatsapp_click') {
        summary.whatsappClicks += 1;
        summary.hourly[hour]!.conversions += 1;
        convertedVisitors.add(ev.v);
        inc(summary.whatsappPlaces, ev.ep ?? 'outro');
      } else if (ev.en === 'route_preset' && ev.ep) {
        inc(summary.routePresets, ev.ep);
      }
    } else if (ev.k === 'eng') {
      if (typeof ev.sec === 'number' && ev.sec > 0) {
        summary.durationSum += ev.sec;
        summary.durationCount += 1;
        if (ev.sec >= 10) engagedVisitors.add(ev.v);
      }
      if (typeof ev.sd === 'number' && ev.sd > 0) {
        summary.scrollSum += ev.sd;
        summary.scrollCount += 1;
        if (ev.sd >= 35) engagedVisitors.add(ev.v);
      }
      if (ev.p === '/' && ev.ms) {
        homeVisitors.add(ev.v);
        const idx = SECTION_INDEX.get(ev.ms);
        if (idx !== undefined) {
          const prev = maxSectionByVisitor.get(ev.v) ?? 0;
          if (idx > prev) maxSectionByVisitor.set(ev.v, idx);
        }
      }
    }
  }

  summary.uniqueVisitors = allVisitors.size;
  summary.homeVisitors = homeVisitors.size;
  summary.engagedVisitors = engagedVisitors.size;
  summary.convertedVisitors = convertedVisitors.size;

  for (let h = 0; h < 24; h += 1) {
    summary.hourly[h]!.visitors = hourlyVisitors[h]!.size;
  }

  for (const maxIdx of maxSectionByVisitor.values()) {
    for (let i = 0; i <= maxIdx; i += 1) {
      const section = LANDING_SECTIONS[i]!;
      summary.funnel[section] += 1;
    }
  }

  return summary;
}

/** Soma aditiva de dois resumos (para compactação incremental ou agregação de período). */
export function mergeDailySummaries(base: DailySummary, add: DailySummary): DailySummary {
  const out = createEmptyDailySummary(base.date);
  out.pageviews = base.pageviews + add.pageviews;
  out.uniqueVisitors = base.uniqueVisitors + add.uniqueVisitors;
  out.engagedVisitors = base.engagedVisitors + add.engagedVisitors;
  out.convertedVisitors = base.convertedVisitors + add.convertedVisitors;
  out.whatsappClicks = base.whatsappClicks + add.whatsappClicks;
  out.totalEvents = base.totalEvents + add.totalEvents;
  out.durationSum = base.durationSum + add.durationSum;
  out.durationCount = base.durationCount + add.durationCount;
  out.scrollSum = base.scrollSum + add.scrollSum;
  out.scrollCount = base.scrollCount + add.scrollCount;
  out.homeVisitors = base.homeVisitors + add.homeVisitors;

  for (let h = 0; h < 24; h += 1) {
    out.hourly[h] = {
      pageviews: (base.hourly[h]?.pageviews ?? 0) + (add.hourly[h]?.pageviews ?? 0),
      visitors: (base.hourly[h]?.visitors ?? 0) + (add.hourly[h]?.visitors ?? 0),
      conversions: (base.hourly[h]?.conversions ?? 0) + (add.hourly[h]?.conversions ?? 0),
    };
  }

  for (const section of LANDING_SECTIONS) {
    out.funnel[section] = (base.funnel[section] ?? 0) + (add.funnel[section] ?? 0);
  }

  mergeMap(out.pages, base.pages);
  mergeMap(out.pages, add.pages);
  mergeMap(out.referrers, base.referrers);
  mergeMap(out.referrers, add.referrers);
  mergeMap(out.utmSources, base.utmSources);
  mergeMap(out.utmSources, add.utmSources);
  mergeMap(out.utmCampaigns, base.utmCampaigns);
  mergeMap(out.utmCampaigns, add.utmCampaigns);
  mergeMap(out.events, base.events);
  mergeMap(out.events, add.events);
  mergeMap(out.whatsappPlaces, base.whatsappPlaces);
  mergeMap(out.whatsappPlaces, add.whatsappPlaces);
  mergeMap(out.routePresets, base.routePresets);
  mergeMap(out.routePresets, add.routePresets);
  mergeMap(out.devices, base.devices);
  mergeMap(out.devices, add.devices);
  mergeMap(out.browsers, base.browsers);
  mergeMap(out.browsers, add.browsers);
  mergeMap(out.os, base.os);
  mergeMap(out.os, add.os);
  mergeMap(out.countries, base.countries);
  mergeMap(out.countries, add.countries);
  mergeMap(out.regions, base.regions);
  mergeMap(out.regions, add.regions);
  mergeMap(out.cities, base.cities);
  mergeMap(out.cities, add.cities);

  return out;
}

function summarizeDays(days: readonly DailySummary[]): DailySummary {
  return days.reduce((acc, day) => mergeDailySummaries(acc, day), createEmptyDailySummary(days[0]?.date ?? ''));
}

function toKpis(total: DailySummary): KpiSummary {
  const uniqueVisitors = total.uniqueVisitors;
  const conversionRate = uniqueVisitors > 0 ? round1((total.convertedVisitors / uniqueVisitors) * 100) : 0;
  const engagementRate = uniqueVisitors > 0 ? round1((total.engagedVisitors / uniqueVisitors) * 100) : 0;
  const avgActiveSeconds = total.durationCount > 0 ? Math.round(total.durationSum / total.durationCount) : 0;
  const avgScrollDepth = total.scrollCount > 0 ? Math.round(total.scrollSum / total.scrollCount) : 0;
  return {
    uniqueVisitors,
    pageviews: total.pageviews,
    whatsappClicks: total.whatsappClicks,
    convertedVisitors: total.convertedVisitors,
    conversionRate,
    engagementRate,
    avgActiveSeconds,
    avgScrollDepth,
    totalEvents: total.totalEvents,
  };
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function pctDelta(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return round1(((current - previous) / previous) * 100);
}

const DEVICE_LABELS: Record<string, string> = {
  mobile: 'Celular',
  desktop: 'Computador',
  tablet: 'Tablet',
};

const COUNTRY_LABELS: Record<string, string> = {
  BR: 'Brasil',
  US: 'Estados Unidos',
  PT: 'Portugal',
  AR: 'Argentina',
  UY: 'Uruguai',
  CL: 'Chile',
  ES: 'Espanha',
  GB: 'Reino Unido',
  FR: 'França',
  DE: 'Alemanha',
  IT: 'Itália',
  CA: 'Canadá',
};

function toRanked(
  map: CountMap,
  labeler: (key: string) => string = (k) => k,
  limit = 12,
): RankedItem[] {
  const entries = Object.entries(map)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const total = entries.reduce((sum, [, count]) => sum + count, 0);
  return entries.slice(0, limit).map(([key, count]) => ({
    key,
    label: labeler(key),
    count,
    share: total > 0 ? round1((count / total) * 100) : 0,
  }));
}

function formatDayLabel(ymd: string): string {
  const [, m, d] = ymd.split('-');
  return `${d}/${m}`;
}

function formatRecentActivity(rawToday: readonly RawAnalyticsEvent[]): RecentActivityItem[] {
  const visitorMeta = new Map<string, { source?: string; city?: string; device?: RawAnalyticsEvent['dev'] }>();
  const chronological = [...rawToday].sort((a, b) => a.t - b.t);
  for (const ev of chronological) {
    if (ev.k === 'pv' && !visitorMeta.has(ev.v)) {
      const city = ev.geo?.ct ? (ev.geo.rg ? `${ev.geo.ct} — ${ev.geo.rg}` : ev.geo.ct) : ev.geo?.rg;
      visitorMeta.set(ev.v, { source: ev.ref, city, device: ev.dev });
    }
  }

  return chronological
    .filter((ev) => ev.k === 'pv' || ev.k === 'ev')
    .slice(-24)
    .reverse()
    .map((ev) => {
      const meta = visitorMeta.get(ev.v);
      if (ev.k === 'pv') {
        return {
          at: ev.t,
          kind: 'pv',
          path: ev.p,
          label: PAGE_LABELS[ev.p] ?? ev.p,
          source: ev.ref ?? meta?.source,
          city: meta?.city,
          device: ev.dev ?? meta?.device,
        };
      }
      const evName = ev.en as TrackEventName;
      const detail = ev.ep ? (PLACEMENT_LABELS[ev.ep] ?? (evName === 'gallery_open' ? `Foto ${ev.ep}` : ev.ep)) : undefined;
      return {
        at: ev.t,
        kind: 'ev',
        path: ev.p,
        label: EVENT_LABELS[evName] ?? evName,
        detail,
        source: meta?.source,
        city: meta?.city,
        device: meta?.device,
      };
    });
}

export interface BuildDashboardInput {
  range: RangeKey;
  currentDays: DailySummary[];
  previousDays: DailySummary[];
  rawToday: RawAnalyticsEvent[];
  nowMs?: number;
}

export function buildDashboardPayload({
  range,
  currentDays,
  previousDays,
  rawToday,
  nowMs = Date.now(),
}: BuildDashboardInput): DashboardPayload {
  const currentTotal = summarizeDays(currentDays);
  const previousTotal = summarizeDays(previousDays);
  const kpis = toKpis(currentTotal);
  const previousKpis = toKpis(previousTotal);

  const deltas: KpiDeltas = {
    uniqueVisitors: pctDelta(kpis.uniqueVisitors, previousKpis.uniqueVisitors),
    pageviews: pctDelta(kpis.pageviews, previousKpis.pageviews),
    whatsappClicks: pctDelta(kpis.whatsappClicks, previousKpis.whatsappClicks),
    conversionRate:
      previousKpis.uniqueVisitors > 0 ? round1(kpis.conversionRate - previousKpis.conversionRate) : null,
  };

  let series: SeriesPoint[];
  if (range === 'today') {
    const todaySummary = currentDays[0] ?? createEmptyDailySummary('');
    series = todaySummary.hourly.map((bucket, hour) => ({
      key: String(hour).padStart(2, '0'),
      label: `${String(hour).padStart(2, '0')}h`,
      pageviews: bucket.pageviews,
      visitors: bucket.visitors,
      conversions: bucket.conversions,
    }));
  } else {
    series = currentDays.map((day) => ({
      key: day.date,
      label: formatDayLabel(day.date),
      pageviews: day.pageviews,
      visitors: day.uniqueVisitors,
      conversions: day.whatsappClicks,
    }));
  }

  const funnelBase = Math.max(currentTotal.homeVisitors, currentTotal.funnel.dia);
  const funnel: FunnelStep[] = [
    ...LANDING_SECTIONS.map((sec) => {
      const visitors = currentTotal.funnel[sec] ?? 0;
      return {
        key: sec,
        label: SECTION_LABELS[sec],
        visitors,
        rate: funnelBase > 0 ? round1((visitors / funnelBase) * 100) : 0,
      };
    }),
    {
      key: 'whatsapp',
      label: 'Clicou no WhatsApp',
      visitors: currentTotal.convertedVisitors,
      rate: funnelBase > 0 ? round1((currentTotal.convertedVisitors / funnelBase) * 100) : 0,
    },
  ];

  // Visitantes ativos nos últimos 5 minutos (apenas a partir de rawToday, em memória)
  const fiveMinAgo = nowMs - 5 * 60 * 1000;
  const activeSet = new Set<string>();
  for (const ev of rawToday) {
    if (ev.t >= fiveMinAgo) activeSet.add(ev.v);
  }

  return {
    range,
    timezone: SITE_TIMEZONE,
    from: currentDays[0]?.date ?? '',
    to: currentDays.at(-1)?.date ?? '',
    generatedAt: nowMs,
    activeNow: activeSet.size,
    kpis,
    previousKpis,
    deltas,
    series,
    funnel,
    pages: toRanked(currentTotal.pages, (k) => PAGE_LABELS[k] ?? k, 10),
    referrers: toRanked(currentTotal.referrers, (k) => k, 12),
    utmCampaigns: toRanked(currentTotal.utmCampaigns, (k) => k, 10),
    whatsappPlaces: toRanked(currentTotal.whatsappPlaces, (k) => PLACEMENT_LABELS[k] ?? k, 14),
    events: toRanked(currentTotal.events, (k) => EVENT_LABELS[k as TrackEventName] ?? k, 12),
    routePresets: toRanked(currentTotal.routePresets, (k) => PLACEMENT_LABELS[k] ?? k, 8),
    devices: toRanked(currentTotal.devices, (k) => DEVICE_LABELS[k] ?? k, 5),
    browsers: toRanked(currentTotal.browsers, (k) => k, 8),
    os: toRanked(currentTotal.os, (k) => k, 8),
    cities: toRanked(currentTotal.cities, (k) => k, 12),
    regions: toRanked(currentTotal.regions, (k) => k, 12),
    countries: toRanked(currentTotal.countries, (k) => COUNTRY_LABELS[k] ?? k, 10),
    recent: formatRecentActivity(rawToday),
  };
}

function escapeCsv(value: string | number): string {
  const s = String(value);
  return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** Gera CSV UTF-8 com BOM (abre acentos corretamente no Excel em português). */
export function dashboardToCsv(data: DashboardPayload): string {
  const lines: string[] = [];
  lines.push('Sítio Recanto dos Amigos — Relatório de Tráfego (cookieless)');
  lines.push(`Período,${escapeCsv(data.from)},a,${escapeCsv(data.to)}`);
  lines.push('');
  lines.push('Série temporal');
  lines.push('Período,Visitantes únicos,Visualizações,Cliques no WhatsApp');
  for (const pt of data.series) {
    lines.push([pt.key, pt.visitors, pt.pageviews, pt.conversions].map(escapeCsv).join(','));
  }
  lines.push('');
  lines.push('Origem dos cliques no WhatsApp');
  lines.push('Local,Cliques,Participação (%)');
  for (const item of data.whatsappPlaces) {
    lines.push([item.label, item.count, item.share].map(escapeCsv).join(','));
  }
  lines.push('');
  lines.push('Canais de origem');
  lines.push('Origem,Visitantes,Participação (%)');
  for (const item of data.referrers) {
    lines.push([item.label, item.count, item.share].map(escapeCsv).join(','));
  }
  lines.push('');
  lines.push('Cidades');
  lines.push('Cidade,Visitantes,Participação (%)');
  for (const item of data.cities) {
    lines.push([item.label, item.count, item.share].map(escapeCsv).join(','));
  }
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
