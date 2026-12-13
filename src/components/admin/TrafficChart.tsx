import { useMemo, useState } from 'react';
import type { RangeKey, SeriesPoint } from '@/lib/analytics/types';

type PrimaryMetric = 'visitors' | 'pageviews';

interface Props {
  series: SeriesPoint[];
  range: RangeKey;
}

const W = 860;
const H = 264;
const PAD = { top: 20, right: 16, bottom: 32, left: 40 };
const INNER_W = W - PAD.left - PAD.right;
const INNER_H = H - PAD.top - PAD.bottom;

function buildSmoothPath(points: Array<[number, number]>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0]![0]} ${points[0]![1]}`;
  let d = `M ${points[0]![0].toFixed(1)} ${points[0]![1].toFixed(1)}`;
  for (let i = 1; i < points.length; i += 1) {
    const [x0, y0] = points[i - 1]!;
    const [x1, y1] = points[i]!;
    const cx = ((x0 + x1) / 2).toFixed(1);
    d += ` C ${cx} ${y0.toFixed(1)}, ${cx} ${y1.toFixed(1)}, ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  }
  return d;
}

export default function TrafficChart({ series, range }: Props) {
  const [metric, setMetric] = useState<PrimaryMetric>('visitors');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const hasData = useMemo(
    () => series.some((p) => p.visitors > 0 || p.pageviews > 0 || p.conversions > 0),
    [series],
  );

  const { maxVal, ticks, linePath, areaPath, coords, barWidth } = useMemo(() => {
    const values = series.map((p) => Math.max(p[metric], p.conversions));
    const rawMax = Math.max(4, ...values);
    const step = rawMax <= 8 ? 2 : rawMax <= 20 ? 5 : rawMax <= 60 ? 15 : Math.ceil(rawMax / 4 / 10) * 10;
    const niceMax = Math.max(step * 4, Math.ceil(rawMax / step) * step);
    const yTicks = [0, 1, 2, 3, 4].map((i) => Math.round((niceMax / 4) * i));

    const count = Math.max(1, series.length);
    const slotW = INNER_W / count;
    const pts: Array<[number, number]> = series.map((pt, idx) => {
      const x = count === 1 ? PAD.left + INNER_W / 2 : PAD.left + (idx + 0.5) * slotW;
      const y = PAD.top + INNER_H - (pt[metric] / niceMax) * INNER_H;
      return [x, y];
    });

    const line = buildSmoothPath(pts);
    const baseY = (PAD.top + INNER_H).toFixed(1);
    const area =
      pts.length > 0
        ? `${line} L ${pts.at(-1)![0].toFixed(1)} ${baseY} L ${pts[0]![0].toFixed(1)} ${baseY} Z`
        : '';

    return {
      maxVal: niceMax,
      ticks: yTicks,
      linePath: line,
      areaPath: area,
      coords: pts,
      barWidth: Math.max(3, Math.min(18, slotW * 0.42)),
    };
  }, [series, metric]);

  const activePoint = activeIndex !== null ? series[activeIndex] : null;
  const xLabelEvery = series.length > 45 ? 10 : series.length > 20 ? 5 : series.length > 10 ? 3 : 1;

  return (
    <section
      aria-labelledby="chart-title"
      className="rounded-2xl border border-rule bg-cream p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="chart-title" className="font-display text-xl sm:text-2xl">
            Evolução do tráfego
          </h2>
          <p className="mt-1 text-sm text-on-ground-soft">
            {range === 'today' ? 'Distribuição por hora no horário de Brasília' : 'Acompanhamento diário com cliques no WhatsApp sobrepostos'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full bg-sand p-1" role="group" aria-label="Métrica da linha principal">
            <button
              type="button"
              onClick={() => setMetric('visitors')}
              aria-pressed={metric === 'visitors'}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                metric === 'visitors' ? 'bg-ink text-cream' : 'text-ink-soft hover:text-ink'
              }`}
            >
              Visitantes
            </button>
            <button
              type="button"
              onClick={() => setMetric('pageviews')}
              aria-pressed={metric === 'pageviews'}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                metric === 'pageviews' ? 'bg-ink text-cream' : 'text-ink-soft hover:text-ink'
              }`}
            >
              Visualizações
            </button>
          </div>
        </div>
      </div>

      {/* Legenda + leitura do ponto selecionado */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-y border-rule py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-4 text-on-ground-soft">
          <span className="inline-flex items-center gap-1.5 font-medium text-ink">
            <span className="inline-block size-2.5 rounded-full bg-ink" aria-hidden="true" />
            {metric === 'visitors' ? 'Visitantes únicos' : 'Visualizações'}
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium text-coral-deep">
            <span className="inline-block size-2.5 rounded-sm bg-coral" aria-hidden="true" />
            Cliques no WhatsApp
          </span>
        </div>

        <div aria-live="polite" className="min-h-4 font-medium tabular-nums">
          {activePoint ? (
            <span className="inline-flex flex-wrap items-center gap-3 text-ink">
              <span className="rounded bg-sand px-2 py-0.5 font-semibold">{activePoint.label}</span>
              <span>{activePoint.visitors.toLocaleString('pt-BR')} visitantes</span>
              <span className="text-ink-soft">{activePoint.pageviews.toLocaleString('pt-BR')} views</span>
              <span className="font-semibold text-coral-deep">
                {activePoint.conversions.toLocaleString('pt-BR')} WhatsApp
              </span>
            </span>
          ) : (
            <span className="text-on-ground-soft">Passe o cursor ou navegue pelo gráfico para detalhar</span>
          )}
        </div>
      </div>

      {!hasData ? (
        <div className="grid h-56 place-items-center text-center">
          <div className="max-w-sm">
            <p className="font-display text-lg">Ainda sem visitas neste período</p>
            <p className="mt-1 text-sm text-on-ground-soft">
              Assim que visitantes acessarem o site publicado na Netlify, os números aparecem aqui automaticamente.
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="h-auto w-full min-w-[540px] select-none"
            role="img"
            aria-label={`Gráfico de ${metric === 'visitors' ? 'visitantes únicos' : 'visualizações'} e cliques no WhatsApp`}
            onMouseLeave={() => setActiveIndex(null)}
          >
            <defs>
              <linearGradient id="sitio-area-grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--ink)" stopOpacity="0.18" />
                <stop offset="100%" stopColor="var(--ink)" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {/* Linhas horizontais de grade + eixo Y */}
            {ticks.map((tick) => {
              const y = PAD.top + INNER_H - (tick / maxVal) * INNER_H;
              return (
                <g key={tick}>
                  <line
                    x1={PAD.left}
                    y1={y}
                    x2={W - PAD.right}
                    y2={y}
                    stroke="var(--rule)"
                    strokeDasharray={tick === 0 ? undefined : '3 4'}
                  />
                  <text
                    x={PAD.left - 8}
                    y={y + 4}
                    textAnchor="end"
                    fontSize="11"
                    fill="var(--ink-soft)"
                    style={{ fontVariantNumeric: 'tabular-nums' }}
                  >
                    {tick}
                  </text>
                </g>
              );
            })}

            {/* Área suave da métrica principal */}
            {areaPath && <path d={areaPath} fill="url(#sitio-area-grad)" />}

            {/* Barras de cliques no WhatsApp */}
            {series.map((pt, idx) => {
              if (pt.conversions <= 0) return null;
              const [cx] = coords[idx]!;
              const barH = Math.max(2, (pt.conversions / maxVal) * INNER_H);
              const y = PAD.top + INNER_H - barH;
              const isActive = activeIndex === idx;
              return (
                <rect
                  key={`conv-${pt.key}`}
                  x={cx - barWidth / 2}
                  y={y}
                  width={barWidth}
                  height={barH}
                  rx={Math.min(4, barWidth / 2)}
                  fill={isActive ? 'var(--coral-deep)' : 'var(--coral)'}
                  opacity={activeIndex === null || isActive ? 0.92 : 0.45}
                />
              );
            })}

            {/* Linha principal */}
            {linePath && (
              <path
                d={linePath}
                fill="none"
                stroke="var(--ink)"
                strokeWidth="2.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Guia vertical e ponto ativo */}
            {activeIndex !== null && coords[activeIndex] && (
              <g>
                <line
                  x1={coords[activeIndex]![0]}
                  y1={PAD.top}
                  x2={coords[activeIndex]![0]}
                  y2={PAD.top + INNER_H}
                  stroke="var(--ink)"
                  strokeOpacity="0.28"
                  strokeDasharray="3 3"
                />
                <circle
                  cx={coords[activeIndex]![0]}
                  cy={coords[activeIndex]![1]}
                  r="5"
                  fill="var(--cream)"
                  stroke="var(--ink)"
                  strokeWidth="2.5"
                />
              </g>
            )}

            {/* Rótulos do eixo X */}
            {series.map((pt, idx) => {
              const showLabel = idx === 0 || idx === series.length - 1 || idx % xLabelEvery === 0;
              if (!showLabel) return null;
              const [cx] = coords[idx]!;
              return (
                <text
                  key={`x-${pt.key}`}
                  x={cx}
                  y={H - 8}
                  textAnchor="middle"
                  fontSize="11"
                  fill={activeIndex === idx ? 'var(--ink)' : 'var(--ink-soft)'}
                  fontWeight={activeIndex === idx ? 700 : 400}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {pt.label}
                </text>
              );
            })}

            {/* Zonas interativas por ponto (mouse + teclado) */}
            {series.map((pt, idx) => {
              const slotW = INNER_W / Math.max(1, series.length);
              const x = PAD.left + idx * slotW;
              return (
                <rect
                  key={`hit-${pt.key}`}
                  x={x}
                  y={PAD.top}
                  width={slotW}
                  height={INNER_H}
                  fill="transparent"
                  tabIndex={0}
                  role="button"
                  aria-label={`${pt.label}: ${pt.visitors} visitantes, ${pt.pageviews} visualizações, ${pt.conversions} cliques no WhatsApp`}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onFocus={() => setActiveIndex(idx)}
                  onBlur={() => setActiveIndex(null)}
                  className="cursor-pointer outline-none"
                />
              );
            })}
          </svg>
        </div>
      )}
    </section>
  );
}
