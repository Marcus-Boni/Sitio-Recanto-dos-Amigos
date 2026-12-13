// Parsing e sanitização puros para coleta cookieless (sem estado, sem rede, sem PII).
import {
  LANDING_SECTIONS,
  TRACK_EVENT_NAMES,
  type DeviceType,
  type EventKind,
  type GeoData,
  type LandingSection,
  type TrackEventName,
  type UtmData,
} from './types.ts';

export const SITE_TIMEZONE = 'America/Sao_Paulo';

const ALLOWED_PAGES = new Set(['/', '/sobre/', '/contato/', '/privacidade/', '/404']);
const ALLOWED_EVENTS = new Set<string>(TRACK_EVENT_NAMES);
const ALLOWED_SECTIONS = new Set<string>(LANDING_SECTIONS);

const dateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: SITE_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const hourFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: SITE_TIMEZONE,
  hour: '2-digit',
  hour12: false,
});

/** Retorna data YYYY-MM-DD e hora 0..23 no fuso do sítio (America/Sao_Paulo). */
export function getLocalDateAndHour(timestampMs = Date.now()): { date: string; hour: number } {
  const dt = new Date(timestampMs);
  const date = dateFormatter.format(dt);
  const rawHour = Number(hourFormatter.format(dt));
  const hour = Number.isFinite(rawHour) ? rawHour % 24 : 0;
  return { date, hour };
}

/** Soma/subtrai dias de uma data YYYY-MM-DD de forma determinística (sem drift de DST). */
export function shiftDate(ymd: string, deltaDays: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + deltaDays));
  return dt.toISOString().slice(0, 10);
}

/** Lista datas YYYY-MM-DD inclusivas entre `from` e `to`. */
export function listDateRange(from: string, to: string): string[] {
  const out: string[] = [];
  let cursor = from;
  for (let guard = 0; guard < 400 && cursor <= to; guard += 1) {
    out.push(cursor);
    cursor = shiftDate(cursor, 1);
  }
  return out;
}

/* -------------------------------------------------------------------------- */
/* Filtro de robôs / crawlers / monitores                                      */
/* -------------------------------------------------------------------------- */

const BOT_PATTERN =
  /bot|crawl|spider|slurp|mediapartners|facebookexternalhit|meta-externalagent|whatsapp|telegrambot|twitterbot|linkedinbot|discordbot|slackbot|pinterest|lighthouse|pagespeed|gtmetrix|pingdom|uptimerobot|statuscake|datadog|newrelic|headlesschrome|playwright|puppeteer|phantomjs|selenium|webdriver|curl\/|wget\/|python-requests|python-urllib|httpx|aiohttp|axios|node-fetch|undici|go-http-client|java\/|okhttp|ruby|php\/|scrapy|gptbot|oai-searchbot|chatgpt-user|claudebot|claude-user|claude-searchbot|anthropic|perplexity|bytespider|ccbot|semrush|ahrefs|mj12bot|dotbot|petalbot|yandex|baiduspider|duckduckbot|applebot|bingpreview|ia_archiver|archive\.org/i;

export function isBotUserAgent(ua: string | null | undefined): boolean {
  if (!ua) return true;
  const trimmed = ua.trim();
  if (trimmed.length < 12) return true;
  return BOT_PATTERN.test(trimmed);
}

/* -------------------------------------------------------------------------- */
/* Dispositivo, navegador e sistema operacional (sem fingerprinting)           */
/* -------------------------------------------------------------------------- */

export interface ParsedUa {
  device: DeviceType;
  browser: string;
  os: string;
}

export function parseUserAgent(ua: string, viewportWidth?: number): ParsedUa {
  const lower = ua.toLowerCase();

  let device: DeviceType = 'desktop';
  if (/ipad|tablet|playbook|silk|(android(?!.*mobi))/i.test(ua)) {
    device = 'tablet';
  } else if (/mobi|iphone|ipod|android.*mobile|windows phone|blackberry/i.test(ua)) {
    device = 'mobile';
  } else if (typeof viewportWidth === 'number' && viewportWidth > 0) {
    if (viewportWidth < 768) device = 'mobile';
    else if (viewportWidth < 1024 && /macintosh/i.test(ua)) device = 'tablet';
  }

  let browser = 'Outro';
  if (lower.includes('instagram')) browser = 'Instagram';
  else if (lower.includes('fban') || lower.includes('fbav')) browser = 'Facebook';
  else if (lower.includes('samsungbrowser')) browser = 'Samsung Internet';
  else if (lower.includes('edg/') || lower.includes('edga/') || lower.includes('edgios/')) browser = 'Edge';
  else if (lower.includes('opr/') || lower.includes('opera')) browser = 'Opera';
  else if (lower.includes('firefox/') || lower.includes('fxios/')) browser = 'Firefox';
  else if (lower.includes('chrome/') || lower.includes('crios/')) browser = 'Chrome';
  else if (lower.includes('safari/')) browser = 'Safari';

  let os = 'Outro';
  if (/iphone|ipad|ipod/i.test(ua)) os = 'iOS';
  else if (/android/i.test(ua)) os = 'Android';
  else if (/windows/i.test(ua)) os = 'Windows';
  else if (/mac os x|macintosh/i.test(ua)) os = 'macOS';
  else if (/cros/i.test(ua)) os = 'ChromeOS';
  else if (/linux/i.test(ua)) os = 'Linux';

  return { device, browser, os };
}

/* -------------------------------------------------------------------------- */
/* Normalização de caminhos, origens e parâmetros UTM                          */
/* -------------------------------------------------------------------------- */

export function normalizePathname(raw: unknown): string {
  if (typeof raw !== 'string') return '/';
  const cleaned = raw.split('?')[0]!.split('#')[0]!.trim().toLowerCase();
  if (!cleaned || cleaned === '/') return '/';
  if (cleaned === '/404' || cleaned === '/404/' || cleaned === '/404.html') return '/404';
  const withSlash = cleaned.endsWith('/') ? cleaned : `${cleaned}/`;
  if (ALLOWED_PAGES.has(withSlash)) return withSlash;
  return '/404';
}

const KNOWN_REFERRERS: Array<[RegExp, string]> = [
  [/(^|\.)google\.[a-z.]+$/i, 'Google'],
  [/(^|\.)g\.co$/i, 'Google'],
  [/(^|\.)instagram\.com$/i, 'Instagram'],
  [/(^|\.)facebook\.com$/i, 'Facebook'],
  [/(^|\.)fb\.com$/i, 'Facebook'],
  [/(^|\.)whatsapp\.com$/i, 'WhatsApp'],
  [/(^|\.)wa\.me$/i, 'WhatsApp'],
  [/(^|\.)chatgpt\.com$/i, 'ChatGPT'],
  [/(^|\.)openai\.com$/i, 'ChatGPT'],
  [/(^|\.)perplexity\.ai$/i, 'Perplexity'],
  [/(^|\.)claude\.ai$/i, 'Claude'],
  [/(^|\.)bing\.com$/i, 'Bing'],
  [/(^|\.)duckduckgo\.com$/i, 'DuckDuckGo'],
  [/(^|\.)yahoo\.com$/i, 'Yahoo'],
  [/(^|\.)tiktok\.com$/i, 'TikTok'],
  [/(^|\.)youtube\.com$/i, 'YouTube'],
  [/(^|\.)youtu\.be$/i, 'YouTube'],
  [/(^|\.)t\.co$/i, 'X / Twitter'],
  [/(^|\.)x\.com$/i, 'X / Twitter'],
  [/(^|\.)linkedin\.com$/i, 'LinkedIn'],
];

export function classifyReferrer(
  rawReferrer: unknown,
  ownHost: string,
  utmSource?: string,
): { source: string; host?: string } {
  if (utmSource) {
    const normalizedUtm = formatKnownSource(utmSource);
    return { source: normalizedUtm };
  }

  if (typeof rawReferrer !== 'string' || !rawReferrer.trim()) {
    return { source: 'Direto / Link compartilhado' };
  }

  try {
    const parsed = new URL(rawReferrer.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return { source: 'Direto / Link compartilhado' };
    }
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    const cleanOwn = ownHost.toLowerCase().replace(/^www\./, '');
    if (!host || host === cleanOwn || host.endsWith('.netlify.app')) {
      return { source: 'Direto / Link compartilhado' };
    }
    for (const [pattern, label] of KNOWN_REFERRERS) {
      if (pattern.test(host)) return { source: label, host };
    }
    return { source: host, host };
  } catch {
    return { source: 'Direto / Link compartilhado' };
  }
}

function formatKnownSource(raw: string): string {
  const lower = raw.toLowerCase();
  if (lower.includes('insta') || lower === 'ig') return 'Instagram';
  if (lower.includes('whats') || lower === 'wpp' || lower === 'wa') return 'WhatsApp';
  if (lower.includes('google') || lower === 'gmb') return 'Google';
  if (lower.includes('face') || lower === 'fb') return 'Facebook';
  if (lower.includes('tiktok')) return 'TikTok';
  if (lower.includes('bing')) return 'Bing';
  if (lower.includes('chatgpt')) return 'ChatGPT';
  if (lower.includes('perplexity')) return 'Perplexity';
  return raw.slice(0, 40);
}

function sanitizeToken(value: unknown, maxLen = 48): string | undefined {
  if (typeof value !== 'string') return undefined;
  const cleaned = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._\- ]+/g, '')
    .replace(/\s+/g, '_')
    .slice(0, maxLen);
  return cleaned || undefined;
}

export function sanitizeUtm(raw: unknown): UtmData | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const source = sanitizeToken(obj.source, 40);
  const medium = sanitizeToken(obj.medium, 40);
  const campaign = sanitizeToken(obj.campaign, 60);
  if (!source && !medium && !campaign) return undefined;
  return {
    ...(source ? { source } : {}),
    ...(medium ? { medium } : {}),
    ...(campaign ? { campaign } : {}),
  };
}

export function sanitizeGeo(raw: {
  country?: { code?: string };
  subdivision?: { code?: string; name?: string };
  city?: string;
} | null | undefined): GeoData | undefined {
  if (!raw) return undefined;
  const cc = typeof raw.country?.code === 'string' ? raw.country.code.trim().toUpperCase().slice(0, 4) : undefined;
  const rg =
    typeof raw.subdivision?.code === 'string' && raw.subdivision.code.trim()
      ? raw.subdivision.code.trim().toUpperCase().slice(0, 12)
      : typeof raw.subdivision?.name === 'string' && raw.subdivision.name.trim()
        ? raw.subdivision.name.trim().slice(0, 40)
        : undefined;
  const ct = typeof raw.city === 'string' && raw.city.trim() ? raw.city.trim().slice(0, 60) : undefined;
  if (!cc && !rg && !ct) return undefined;
  return {
    ...(cc ? { cc } : {}),
    ...(rg ? { rg } : {}),
    ...(ct ? { ct } : {}),
  };
}

/* -------------------------------------------------------------------------- */
/* Validação do payload recebido do cliente                                    */
/* -------------------------------------------------------------------------- */

export interface SanitizedClientPayload {
  kind: EventKind;
  path: string;
  referrer?: string;
  utm?: UtmData;
  viewportWidth?: number;
  eventName?: TrackEventName;
  eventPlace?: string;
  activeSeconds?: number;
  scrollDepth?: number;
  maxSection?: LandingSection;
}

export function sanitizeClientPayload(raw: unknown): SanitizedClientPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const kind = obj.k;
  if (kind !== 'pv' && kind !== 'ev' && kind !== 'eng') return null;

  const path = normalizePathname(obj.p);

  if (kind === 'pv') {
    const referrer = typeof obj.ref === 'string' ? obj.ref.slice(0, 300) : undefined;
    const utm = sanitizeUtm(obj.utm);
    const viewportWidth =
      typeof obj.vw === 'number' && Number.isFinite(obj.vw) && obj.vw > 0 && obj.vw < 10000
        ? Math.round(obj.vw)
        : undefined;
    return { kind, path, referrer, utm, viewportWidth };
  }

  if (kind === 'ev') {
    if (typeof obj.en !== 'string' || !ALLOWED_EVENTS.has(obj.en)) return null;
    const eventPlace = sanitizeToken(obj.ep, 48);
    return {
      kind,
      path,
      eventName: obj.en as TrackEventName,
      eventPlace,
    };
  }

  // kind === 'eng'
  const activeSeconds =
    typeof obj.sec === 'number' && Number.isFinite(obj.sec)
      ? Math.max(0, Math.min(1800, Math.round(obj.sec)))
      : 0;
  const scrollDepth =
    typeof obj.sd === 'number' && Number.isFinite(obj.sd)
      ? Math.max(0, Math.min(100, Math.round(obj.sd)))
      : 0;
  const maxSection =
    typeof obj.ms === 'string' && ALLOWED_SECTIONS.has(obj.ms)
      ? (obj.ms as LandingSection)
      : undefined;

  if (activeSeconds === 0 && scrollDepth === 0 && !maxSection) return null;

  return {
    kind,
    path,
    activeSeconds,
    scrollDepth,
    maxSection,
  };
}
