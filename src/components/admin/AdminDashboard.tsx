import { useCallback, useEffect, useState, type SyntheticEvent } from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowLeft,
  ArrowUpRight,
  Clock,
  Download,
  Eye,
  EyeOff,
  FileJson,
  Lock,
  LogOut,
  MessageCircle,
  Monitor,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Tablet,
  Users,
} from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { dashboardToCsv } from '@/lib/analytics/aggregate';
import type { DashboardPayload, DeviceType, RangeKey } from '@/lib/analytics/types';
import BreakdownCard from './BreakdownCard';
import { buildDemoDashboard } from './demoData';
import FunnelCard from './FunnelCard';
import TrafficChart from './TrafficChart';
import UtmBuilder from './UtmBuilder';

const RANGES: readonly { key: RangeKey; label: string }[] = [
  { key: 'today', label: 'Hoje' },
  { key: '7d', label: '7 dias' },
  { key: '30d', label: '30 dias' },
  { key: '90d', label: '90 dias' },
];

type AuthPhase = 'checking' | 'login' | 'unconfigured' | 'authenticated' | 'local_offline';

function isLocalhost(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
}

function formatDuration(seconds: number): string {
  if (!seconds || seconds <= 0) return '—';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m === 0 ? `${s}s` : `${m}m ${String(s).padStart(2, '0')}s`;
}

function formatTimeBr(timestampMs: number): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(timestampMs));
}

function formatRangeHuman(from: string, to: string): string {
  if (!from || !to) return '';
  const fmt = (ymd: string) => {
    const [y, m, d] = ymd.split('-');
    return `${d}/${m}/${y}`;
  };
  return from === to ? fmt(to) : `${fmt(from)} a ${fmt(to)}`;
}

function DeltaBadge({ value, suffix = '%', dark = false }: { value: number | null; suffix?: string; dark?: boolean }) {
  if (value === null) return null;
  const positive = value > 0;
  const zero = value === 0;
  const tone = dark
    ? positive
      ? 'bg-amber/20 text-amber'
      : zero
        ? 'bg-cream/10 text-cream-dim'
        : 'bg-coral/25 text-cream'
    : positive
      ? 'bg-ink/10 text-ink'
      : zero
        ? 'bg-sand text-ink-soft'
        : 'bg-coral/20 text-coral-deep';

  return (
    <span className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${tone}`}>
      {!zero && (positive ? <ArrowUpRight className="size-3.5" aria-hidden="true" /> : <ArrowDownRight className="size-3.5" aria-hidden="true" />)}
      {positive ? '+' : ''}
      {value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}
      {suffix}
    </span>
  );
}

function DeviceIcon({ device }: { device?: DeviceType }) {
  if (device === 'mobile') return <Smartphone className="size-3.5 shrink-0 text-ink-soft" aria-label="Celular" />;
  if (device === 'tablet') return <Tablet className="size-3.5 shrink-0 text-ink-soft" aria-label="Tablet" />;
  return <Monitor className="size-3.5 shrink-0 text-ink-soft" aria-label="Computador" />;
}

export default function AdminDashboard() {
  const [phase, setPhase] = useState<AuthPhase>('checking');
  const [demoMode, setDemoMode] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [authError, setAuthError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [range, setRange] = useState<RangeKey>('30d');
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [statsError, setStatsError] = useState('');

  const fetchStats = useCallback(async (targetRange: RangeKey, isDemo: boolean) => {
    setStatsError('');
    if (isDemo) {
      setData(buildDemoDashboard(targetRange));
      return;
    }
    setLoading(true);
    try {
      const response = await fetch(`/api/admin/stats?range=${targetRange}`, {
        credentials: 'same-origin',
        cache: 'no-store',
      });
      if (response.status === 401) {
        setPhase('login');
        setData(null);
        return;
      }
      if (!response.ok) throw new Error(String(response.status));
      const payload = (await response.json()) as DashboardPayload;
      setData(payload);
    } catch {
      setStatsError('Não foi possível carregar os dados agora. Tente atualizar em alguns instantes.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch('/api/admin/auth', { credentials: 'same-origin', cache: 'no-store' });
        if (!active) return;
        if (res.status === 404 && isLocalhost()) {
          setPhase('local_offline');
          return;
        }
        if (!res.ok) {
          setPhase('login');
          return;
        }
        const status = (await res.json()) as { authenticated: boolean; configured: boolean };
        if (!status.configured) {
          setPhase('unconfigured');
          return;
        }
        if (status.authenticated) {
          setPhase('authenticated');
          void fetchStats(range, false);
        } else {
          setPhase('login');
        }
      } catch {
        if (!active) return;
        setPhase(isLocalhost() ? 'local_offline' : 'login');
      }
    })();
    return () => {
      active = false;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function changeRange(next: RangeKey) {
    setRange(next);
    void fetchStats(next, demoMode);
  }

  async function handleLogin(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!password.trim() || submitting) return;
    setSubmitting(true);
    setAuthError('');
    try {
      const res = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ password, remember }),
      });
      if (res.status === 401) {
        setAuthError('Senha incorreta. Tente novamente.');
        return;
      }
      if (res.status === 429) {
        setAuthError('Muitas tentativas seguidas. Aguarde alguns minutos e tente de novo.');
        return;
      }
      if (res.status === 503) {
        setPhase('unconfigured');
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      setPassword('');
      setPhase('authenticated');
      void fetchStats(range, false);
    } catch {
      setAuthError('Não foi possível validar o acesso agora.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogout() {
    if (demoMode) {
      setDemoMode(false);
      setData(null);
      setPhase('local_offline');
      return;
    }
    await fetch('/api/admin/auth', { method: 'DELETE', credentials: 'same-origin' }).catch(() => {});
    setData(null);
    setPhase('login');
  }

  function enterLocalDemo() {
    if (!isLocalhost()) return;
    setDemoMode(true);
    setPhase('authenticated');
    setData(buildDemoDashboard(range));
  }

  function exportCsv() {
    if (!data) return;
    if (!demoMode) {
      window.location.href = `/api/admin/stats?range=${range}&format=csv`;
      return;
    }
    const blob = new Blob([dashboardToCsv(data)], { type: 'text/csv;charset=utf-8' });
    downloadBlob(blob, `sitio-trafego-demo-${range}.csv`);
  }

  function exportJson() {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
    downloadBlob(blob, `sitio-trafego-${demoMode ? 'demo-' : ''}${range}-${data.to || 'relatorio'}.json`);
  }

  /* ── Tela de verificação inicial ── */
  if (phase === 'checking') {
    return (
      <div data-ground="day" className="grid min-h-svh place-items-center p-6">
        <div className="flex items-center gap-3 text-sm font-medium text-ink-soft">
          <RefreshCw className="size-4 animate-spin" aria-hidden="true" />
          Verificando sessão do painel…
        </div>
      </div>
    );
  }

  /* ── Telas de acesso (login / não configurado / local offline) ── */
  if (phase !== 'authenticated') {
    return (
      <div data-ground="day" className="min-h-svh">
        <header className="wrap flex h-20 items-center justify-between gap-4">
          <a href="/" translate="no" className="font-display text-lg">
            Recanto dos Amigos
          </a>
          <a href="/" className="link-draw inline-flex items-center gap-2 text-sm font-medium">
            <ArrowLeft className="size-4" aria-hidden="true" />
            Voltar para o site
          </a>
        </header>

        <main id="conteudo" className="wrap grid place-items-center py-12 lg:py-20">
          <div className="w-full max-w-md overflow-hidden rounded-3xl border border-rule bg-cream shadow-[0_24px_60px_-32px_rgb(11_37_25/0.35)]">
            <div data-ground="night" className="px-7 py-7">
              <div className="inline-flex items-center gap-2 rounded-full bg-cream/10 px-3 py-1 text-xs font-semibold text-amber">
                <Lock className="size-3.5" aria-hidden="true" />
                Área restrita
              </div>
              <h1 className="display-md mt-4">Painel de tráfego</h1>
              <p className="mt-2 text-sm text-cream-dim">
                Estatísticas anônimas do Sítio Recanto dos Amigos, sem cookies e hospedadas na própria Netlify.
              </p>
            </div>

            <div className="p-7">
              {phase === 'unconfigured' ? (
                <div className="space-y-4 text-sm">
                  <p className="font-semibold text-ink">Falta definir a senha do painel na Netlify.</p>
                  <ol className="list-decimal space-y-2 pl-5 text-ink-soft">
                    <li>
                      Abra o projeto na Netlify → <strong>Project configuration → Environment variables</strong>.
                    </li>
                    <li>
                      Crie a variável <code className="rounded bg-sand px-1.5 py-0.5 font-semibold text-ink">ANALYTICS_ADMIN_PASSWORD</code> com uma senha forte (escopo Functions).
                    </li>
                    <li>Faça um novo deploy e recarregue esta página.</li>
                  </ol>
                </div>
              ) : phase === 'local_offline' ? (
                <div className="space-y-4 text-sm">
                  <p className="font-semibold text-ink">Ambiente local sem Netlify Functions ativas</p>
                  <p className="text-ink-soft">
                    O comando <code className="rounded bg-sand px-1.5 py-0.5 text-ink">npm run dev</code> serve só o Astro estático.
                    Para testar as funções reais localmente use <code className="rounded bg-sand px-1.5 py-0.5 text-ink">npx netlify dev</code>, ou abra uma prévia visual com dados fictícios.
                  </p>
                  <button
                    type="button"
                    onClick={enterLocalDemo}
                    className={`${buttonVariants({ variant: 'cta', size: 'pill' })} w-full`}
                  >
                    Abrir prévia com dados de exemplo
                  </button>
                </div>
              ) : (
                <form onSubmit={handleLogin} className="space-y-4">
                  <label className="grid gap-1.5 text-sm font-semibold text-ink">
                    Senha de acesso
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="current-password"
                        required
                        autoFocus
                        placeholder="Digite a senha do painel"
                        className="h-11 w-full rounded-xl border border-input bg-cream pr-11 pl-3.5 text-base font-normal text-ink outline-none focus:border-coral-deep"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                        className="absolute top-1/2 right-2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-ink-soft hover:bg-sand hover:text-ink"
                      >
                        {showPassword ? <EyeOff className="size-4" aria-hidden="true" /> : <Eye className="size-4" aria-hidden="true" />}
                      </button>
                    </div>
                  </label>

                  <label className="flex cursor-pointer items-center gap-2.5 text-sm text-ink-soft">
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(e) => setRemember(e.target.checked)}
                      className="size-4 accent-ink"
                    />
                    Manter conectado neste navegador por 7 dias
                  </label>

                  {authError && (
                    <p role="alert" className="rounded-xl bg-coral/20 px-3.5 py-2.5 text-sm font-medium text-coral-deep">
                      {authError}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className={`${buttonVariants({ variant: 'cta', size: 'xl' })} w-full`}
                  >
                    {submitting ? 'Entrando…' : 'Entrar no painel'}
                  </button>
                </form>
              )}
            </div>
          </div>
        </main>
      </div>
    );
  }

  /* ── Painel principal autenticado ── */
  return (
    <div data-ground="day" className="min-h-svh pb-20">
      {/* Cabeçalho fixo do painel */}
      <header className="sticky top-0 z-40 border-b border-rule bg-cream/92 backdrop-blur-md">
        <div className="wrap flex flex-wrap items-center justify-between gap-4 py-3.5">
          <div className="flex items-center gap-4">
            <a href="/" className="font-display text-lg hover:text-coral-deep" translate="no">
              Recanto dos Amigos
            </a>
            <span className="hidden h-4 w-px bg-rule sm:inline-block" aria-hidden="true" />
            <div className="flex items-center gap-2 text-xs font-semibold text-ink-soft">
              <span className="relative flex size-2.5" aria-hidden="true">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-coral opacity-70" />
                <span className="relative inline-flex size-2.5 rounded-full bg-coral-deep" />
              </span>
              <span className="tabular-nums text-ink">
                {data
                  ? data.activeNow === 0
                    ? 'Nenhum online agora'
                    : `${data.activeNow} online agora`
                  : 'Carregando…'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Seletor de período */}
            <div className="inline-flex rounded-full bg-sand p-1" role="group" aria-label="Período de análise">
              {RANGES.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => changeRange(item.key)}
                  aria-pressed={range === item.key}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    range === item.key ? 'bg-ink text-cream' : 'text-ink-soft hover:text-ink'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => void fetchStats(range, demoMode)}
              disabled={loading}
              aria-label="Atualizar dados"
              className="grid size-9 place-items-center rounded-full border border-rule bg-cream text-ink transition-colors hover:bg-sand disabled:opacity-50"
            >
              <RefreshCw className={`size-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={exportCsv}
              disabled={!data}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-rule bg-cream px-3.5 text-xs font-semibold text-ink transition-colors hover:bg-sand disabled:opacity-50"
            >
              <Download className="size-3.5" aria-hidden="true" />
              CSV
            </button>

            <button
              type="button"
              onClick={exportJson}
              disabled={!data}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-rule bg-cream px-3.5 text-xs font-semibold text-ink transition-colors hover:bg-sand disabled:opacity-50"
            >
              <FileJson className="size-3.5" aria-hidden="true" />
              JSON
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-ink px-3.5 text-xs font-semibold text-cream transition-opacity hover:opacity-90"
            >
              <LogOut className="size-3.5" aria-hidden="true" />
              Sair
            </button>
          </div>
        </div>
      </header>

      <main id="conteudo" className="wrap pt-8">
        {/* Banner de modo demonstração (apenas localhost) */}
        {demoMode && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-coral/40 bg-coral/15 px-4 py-3 text-sm text-ink">
            <p>
              <strong>Prévia local com dados fictícios.</strong> Em produção na Netlify (ou com{' '}
              <code className="rounded bg-cream/80 px-1.5 py-0.5 text-xs">npx netlify dev</code>), este painel exibe o tráfego real do site.
            </p>
          </div>
        )}

        {/* Título e metadados do período */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.14em] text-coral-deep uppercase">
              Analytics próprio · Sem cookies
            </p>
            <h1 className="display-md mt-1">Tráfego e conversões</h1>
          </div>
          <div className="text-sm text-ink-soft">
            {data && (
              <p className="tabular-nums">
                Período: <strong className="font-semibold text-ink">{formatRangeHuman(data.from, data.to)}</strong> · Atualizado às{' '}
                {formatTimeBr(data.generatedAt)}
              </p>
            )}
            {!demoMode && (
              <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-ink-soft">
                <ShieldCheck className="size-3.5 text-coral-deep" aria-hidden="true" />
                Suas próprias visitas ao site são ignoradas enquanto esta sessão estiver ativa.
              </p>
            )}
          </div>
        </div>

        {statsError && (
          <div role="alert" className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-coral/20 px-5 py-4 text-sm text-coral-deep">
            <span>{statsError}</span>
            <button
              type="button"
              onClick={() => void fetchStats(range, demoMode)}
              className="rounded-full bg-ink px-4 py-1.5 text-xs font-semibold text-cream"
            >
              Tentar novamente
            </button>
          </div>
        )}

        {/* Esqueleto de carregamento inicial */}
        {!data && loading ? (
          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-36 animate-pulse rounded-2xl bg-sand/70" />
            ))}
          </div>
        ) : null}

        {data && (
          <div className="mt-7 space-y-6">
            {/* 4 KPIs principais */}
            <section aria-label="Resumo do período" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {/* Visitantes únicos */}
              <article className="rounded-2xl border border-rule bg-cream p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-ink-soft uppercase">
                    <Users className="size-3.5" aria-hidden="true" />
                    Visitantes únicos
                  </span>
                  <DeltaBadge value={data.deltas.uniqueVisitors} />
                </div>
                <p className="mt-3 font-display text-4xl leading-none tabular-nums">
                  {data.kpis.uniqueVisitors.toLocaleString('pt-BR')}
                </p>
                <p className="mt-2.5 text-xs text-ink-soft">
                  Soma de visitantes únicos/dia (sem cookies)
                </p>
              </article>

              {/* Visualizações */}
              <article className="rounded-2xl border border-rule bg-cream p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-ink-soft uppercase">
                    <Activity className="size-3.5" aria-hidden="true" />
                    Visualizações
                  </span>
                  <DeltaBadge value={data.deltas.pageviews} />
                </div>
                <p className="mt-3 font-display text-4xl leading-none tabular-nums">
                  {data.kpis.pageviews.toLocaleString('pt-BR')}
                </p>
                <p className="mt-2.5 text-xs text-ink-soft tabular-nums">
                  {data.kpis.uniqueVisitors > 0
                    ? `${(data.kpis.pageviews / data.kpis.uniqueVisitors).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} páginas por visitante`
                    : 'Total de páginas abertas'}
                </p>
              </article>

              {/* Conversão WhatsApp — destaque noturno */}
              <article data-ground="night" className="rounded-2xl p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-cream-dim uppercase">
                    <MessageCircle className="size-3.5 text-amber" aria-hidden="true" />
                    Cliques no WhatsApp
                  </span>
                  <DeltaBadge value={data.deltas.whatsappClicks} dark />
                </div>
                <div className="mt-3 flex items-baseline gap-3">
                  <p className="font-display text-4xl leading-none text-amber tabular-nums">
                    {data.kpis.whatsappClicks.toLocaleString('pt-BR')}
                  </p>
                  <span className="rounded-full bg-cream/12 px-2.5 py-0.5 text-xs font-semibold text-cream tabular-nums">
                    {data.kpis.conversionRate.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% conv.
                  </span>
                </div>
                <p className="mt-2.5 text-xs text-cream-dim tabular-nums">
                  {data.kpis.convertedVisitors.toLocaleString('pt-BR')}{' '}
                  {data.kpis.convertedVisitors === 1 ? 'visitante iniciou conversa' : 'visitantes iniciaram conversa'}
                </p>
              </article>

              {/* Engajamento */}
              <article className="rounded-2xl border border-rule bg-cream p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-ink-soft uppercase">
                    <Clock className="size-3.5" aria-hidden="true" />
                    Engajamento
                  </span>
                  <span className="rounded-full bg-sand px-2 py-0.5 text-xs font-semibold text-ink tabular-nums">
                    {data.kpis.engagementRate.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%
                  </span>
                </div>
                <p className="mt-3 font-display text-4xl leading-none tabular-nums">
                  {formatDuration(data.kpis.avgActiveSeconds)}
                </p>
                <p className="mt-2.5 text-xs text-ink-soft tabular-nums">
                  Tempo ativo médio · rolagem média de {data.kpis.avgScrollDepth}%
                </p>
              </article>
            </section>

            {/* Gráfico principal */}
            <TrafficChart series={data.series} range={range} />

            {/* Linha 2: Funil da home + Conversões detalhadas */}
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <FunnelCard steps={data.funnel} />
              </div>
              <div className="lg:col-span-5">
                <BreakdownCard
                  title="Conversões e ações"
                  subtitle="Quais botões e recursos geram mais interesse"
                  tabs={[
                    {
                      id: 'whatsapp',
                      label: 'WhatsApp',
                      items: data.whatsappPlaces,
                      unit: 'cliques',
                      accent: 'coral',
                      emptyText: 'Nenhum clique no WhatsApp registrado neste período.',
                    },
                    {
                      id: 'events',
                      label: 'Todas ações',
                      items: data.events,
                      unit: 'eventos',
                      emptyText: 'Nenhuma interação registrada neste período.',
                    },
                    {
                      id: 'routes',
                      label: 'Rotas 3D',
                      items: data.routePresets,
                      unit: 'visualizações',
                      emptyText: 'Nenhuma rota pronta foi aberta no mapa 3D neste período.',
                    },
                  ]}
                />
              </div>
            </div>

            {/* Linha 3: Origem + Geografia + Tecnologia/Páginas */}
            <div className="grid gap-6 lg:grid-cols-3">
              <BreakdownCard
                title="Origem do tráfego"
                subtitle="Como o visitante chegou ao site"
                tabs={[
                  {
                    id: 'referrers',
                    label: 'Canais',
                    items: data.referrers,
                    unit: 'visitantes',
                    emptyText: 'Sem origens registradas neste período.',
                  },
                  {
                    id: 'utm',
                    label: 'Campanhas UTM',
                    items: data.utmCampaigns,
                    unit: 'visitantes',
                    emptyText: 'Use o gerador de link UTM abaixo para medir campanhas específicas.',
                  },
                ]}
              />

              <BreakdownCard
                title="De onde acessam"
                subtitle="Localização aproximada pela borda da Netlify"
                tabs={[
                  {
                    id: 'cities',
                    label: 'Cidades',
                    items: data.cities,
                    unit: 'visitantes',
                    emptyText: 'Sem dados de cidade neste período.',
                  },
                  {
                    id: 'regions',
                    label: 'Estados',
                    items: data.regions,
                    unit: 'visitantes',
                    emptyText: 'Sem dados de estado neste período.',
                  },
                  {
                    id: 'countries',
                    label: 'Países',
                    items: data.countries,
                    unit: 'visitantes',
                    emptyText: 'Sem dados de país neste período.',
                  },
                ]}
              />

              <BreakdownCard
                title="Páginas e aparelhos"
                subtitle="Onde navegam e de qual dispositivo"
                tabs={[
                  {
                    id: 'pages',
                    label: 'Páginas',
                    items: data.pages,
                    unit: 'visualizações',
                  },
                  {
                    id: 'devices',
                    label: 'Aparelhos',
                    items: data.devices,
                    unit: 'visitantes',
                  },
                  {
                    id: 'browsers',
                    label: 'Navegadores',
                    items: data.browsers,
                    unit: 'visitantes',
                  },
                  {
                    id: 'os',
                    label: 'Sistemas',
                    items: data.os,
                    unit: 'visitantes',
                  },
                ]}
              />
            </div>

            {/* Linha 4: Atividade recente de hoje + Gerador de link UTM */}
            <div className="grid gap-6 lg:grid-cols-12">
              <section
                aria-labelledby="recent-title"
                className="rounded-2xl border border-rule bg-cream p-5 sm:p-6 lg:col-span-6"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <div>
                    <h2 id="recent-title" className="font-display text-xl">
                      Atividade recente de hoje
                    </h2>
                    <p className="mt-0.5 text-sm text-on-ground-soft">
                      Eventos anônimos registrados hoje (sem IP nem dados pessoais)
                    </p>
                  </div>
                </div>

                {data.recent.length === 0 ? (
                  <p className="py-10 text-center text-sm text-on-ground-soft">
                    Ainda não houve visitas registradas hoje.
                  </p>
                ) : (
                  <ul className="mt-4 divide-y divide-rule">
                    {data.recent.slice(0, 12).map((item, idx) => {
                      const isWhatsapp = item.label === 'Clique no WhatsApp';
                      return (
                        <li key={`${item.at}-${idx}`} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <DeviceIcon device={item.device} />
                            <div className="min-w-0">
                              <p className="truncate font-medium text-ink">
                                <span className={isWhatsapp ? 'font-semibold text-coral-deep' : undefined}>
                                  {item.label}
                                </span>
                                {item.detail && <span className="text-ink-soft"> · {item.detail}</span>}
                              </p>
                              <p className="truncate text-xs text-ink-soft">
                                {[item.source, item.city].filter(Boolean).join(' · ') || item.path}
                              </p>
                            </div>
                          </div>
                          <time className="shrink-0 text-xs font-medium text-ink-soft tabular-nums">
                            {formatTimeBr(item.at)}
                          </time>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>

              <div className="flex flex-col gap-6 lg:col-span-6">
                <UtmBuilder demoMode={demoMode} />

                <aside className="rounded-2xl border border-rule bg-sand/55 p-5 text-xs leading-relaxed text-ink-soft">
                  <p className="font-semibold text-ink">Privacidade aplicada por arquitetura (LGPD)</p>
                  <p className="mt-1.5">
                    O site público não grava cookies, não usa armazenamento do navegador nem gera fingerprint persistente.
                    Visitantes únicos são contabilizados com um código criptográfico temporário cujo sal aleatório é
                    apagado automaticamente na virada de cada dia, mantendo apenas os totais agregados em{' '}
                    <code className="rounded bg-cream px-1 py-0.5 text-ink">Netlify Blobs</code>.
                  </p>
                </aside>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
