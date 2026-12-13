// Tipos e catálogo compartilhados entre o coletor, as funções da Netlify e o painel /admin.
// Sem import "@/": funções da Netlify e testes em Node importam este módulo direto.

export type EventKind = 'pv' | 'ev' | 'eng';

export type DeviceType = 'mobile' | 'tablet' | 'desktop';

export type TrackEventName =
  | 'whatsapp_click'
  | 'route_gps'
  | 'route_preset'
  | 'gallery_open'
  | 'maps_click'
  | 'waze_click'
  | 'instagram_click'
  | 'phone_click'
  | 'reviews_click';

export const TRACK_EVENT_NAMES: readonly TrackEventName[] = [
  'whatsapp_click',
  'route_gps',
  'route_preset',
  'gallery_open',
  'maps_click',
  'waze_click',
  'instagram_click',
  'phone_click',
  'reviews_click',
] as const;

export type LandingSection = 'dia' | 'avaliacoes' | 'casa' | 'tem' | 'galeria' | 'chegar' | 'rodape';

export const LANDING_SECTIONS: readonly LandingSection[] = [
  'dia',
  'avaliacoes',
  'casa',
  'tem',
  'galeria',
  'chegar',
  'rodape',
] as const;

export const SECTION_LABELS: Record<LandingSection, string> = {
  dia: 'Um dia no sítio',
  avaliacoes: 'Avaliações',
  casa: 'A casa',
  tem: 'O que tem',
  galeria: 'Galeria de fotos',
  chegar: 'Como chegar',
  rodape: 'Fechamento e modalidades',
};

export const EVENT_LABELS: Record<TrackEventName, string> = {
  whatsapp_click: 'Clique no WhatsApp',
  route_gps: 'Rota da minha casa (GPS)',
  route_preset: 'Rota de ponto pronto',
  gallery_open: 'Foto ampliada na galeria',
  maps_click: 'Abrir no Google Maps',
  waze_click: 'Abrir no Waze',
  instagram_click: 'Abrir Instagram',
  phone_click: 'Clique no telefone',
  reviews_click: 'Ver avaliações no Google',
};

export const PLACEMENT_LABELS: Record<string, string> = {
  hero: 'Topo (Hero)',
  header: 'Cabeçalho fixo',
  mobile_nav: 'Menu mobile',
  day_night: 'Painel 20:30 (Riacho)',
  float: 'Botão flutuante (celular)',
  location: 'Seção Como chegar',
  route_panel: 'Painel do mapa 3D',
  route_gap: 'Aviso de estrada final (mapa)',
  finale: 'Fechamento principal',
  modality_day_use: 'Modalidade: Day use',
  modality_pernoite: 'Modalidade: Pernoite / fim de semana',
  modality_eventos: 'Modalidade: Eventos',
  reviews: 'Seção Avaliações',
  pagina_sobre: 'Página Sobre',
  pagina_contato: 'Página Contato',
  pagina_privacidade: 'Página Privacidade',
  pagina_404: 'Página 404',
  vitoria: 'Vitória (Centro)',
  'vila-velha': 'Vila Velha (Centro)',
  guarapari: 'Guarapari (Centro)',
  aeroporto: 'Aeroporto de Vitória',
  request: 'Solicitou rota',
  success: 'Rota calculada',
  denied: 'Permissão negada',
  unavailable: 'Localização indisponível',
  failed: 'Falha ao calcular',
};

export const PAGE_LABELS: Record<string, string> = {
  '/': 'Página inicial',
  '/sobre/': 'Sobre o sítio',
  '/contato/': 'Contato e como chegar',
  '/privacidade/': 'Política de privacidade',
  '/404': 'Página não encontrada (404)',
};

export interface UtmData {
  source?: string;
  medium?: string;
  campaign?: string;
}

export interface GeoData {
  cc?: string;
  rg?: string;
  ct?: string;
}

/** Evento bruto salvo durante o dia corrente em `raw/YYYY-MM-DD/<ts>-<rand>.json`. Sem IP nem PII. */
export interface RawAnalyticsEvent {
  t: number;
  d: string;
  h: number;
  /** Hash diário irreversível (16 hex), descartado na compactação do dia. */
  v: string;
  k: EventKind;
  p: string;
  ref?: string;
  refHost?: string;
  utm?: UtmData;
  dev?: DeviceType;
  br?: string;
  os?: string;
  geo?: GeoData;
  en?: TrackEventName;
  ep?: string;
  sec?: number;
  sd?: number;
  ms?: LandingSection;
}

export type CountMap = Record<string, number>;

export interface HourlyBucket {
  pageviews: number;
  visitors: number;
  conversions: number;
}

/** Resumo compactado de um dia fechado (`daily/YYYY-MM-DD.json`). Não contém hashes de visitantes. */
export interface DailySummary {
  date: string;
  pageviews: number;
  uniqueVisitors: number;
  engagedVisitors: number;
  convertedVisitors: number;
  whatsappClicks: number;
  totalEvents: number;
  durationSum: number;
  durationCount: number;
  scrollSum: number;
  scrollCount: number;
  hourly: HourlyBucket[];
  pages: CountMap;
  referrers: CountMap;
  utmSources: CountMap;
  utmCampaigns: CountMap;
  events: CountMap;
  whatsappPlaces: CountMap;
  routePresets: CountMap;
  devices: CountMap;
  browsers: CountMap;
  os: CountMap;
  countries: CountMap;
  regions: CountMap;
  cities: CountMap;
  /** Visitantes únicos na home que alcançaram pelo menos esta seção. */
  funnel: Record<LandingSection, number>;
  homeVisitors: number;
}

export type RangeKey = 'today' | '7d' | '30d' | '90d';

export interface RankedItem {
  key: string;
  label: string;
  count: number;
  share: number;
}

export interface FunnelStep {
  key: string;
  label: string;
  visitors: number;
  rate: number;
}

export interface SeriesPoint {
  key: string;
  label: string;
  pageviews: number;
  visitors: number;
  conversions: number;
}

export interface RecentActivityItem {
  at: number;
  kind: EventKind;
  path: string;
  label: string;
  detail?: string;
  source?: string;
  city?: string;
  device?: DeviceType;
}

export interface KpiSummary {
  uniqueVisitors: number;
  pageviews: number;
  whatsappClicks: number;
  convertedVisitors: number;
  conversionRate: number;
  engagementRate: number;
  avgActiveSeconds: number;
  avgScrollDepth: number;
  totalEvents: number;
}

export interface KpiDeltas {
  uniqueVisitors: number | null;
  pageviews: number | null;
  whatsappClicks: number | null;
  conversionRate: number | null;
}

export interface DashboardPayload {
  range: RangeKey;
  timezone: string;
  from: string;
  to: string;
  generatedAt: number;
  activeNow: number;
  kpis: KpiSummary;
  previousKpis: KpiSummary;
  deltas: KpiDeltas;
  series: SeriesPoint[];
  funnel: FunnelStep[];
  pages: RankedItem[];
  referrers: RankedItem[];
  utmCampaigns: RankedItem[];
  whatsappPlaces: RankedItem[];
  events: RankedItem[];
  routePresets: RankedItem[];
  devices: RankedItem[];
  browsers: RankedItem[];
  os: RankedItem[];
  cities: RankedItem[];
  regions: RankedItem[];
  countries: RankedItem[];
  recent: RecentActivityItem[];
  demo?: boolean;
}
