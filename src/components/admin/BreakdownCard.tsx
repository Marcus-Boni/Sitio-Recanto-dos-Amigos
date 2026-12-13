import { useState } from 'react';
import type { RankedItem } from '@/lib/analytics/types';

export interface BreakdownTab {
  id: string;
  label: string;
  items: RankedItem[];
  unit: string;
  emptyText?: string;
  accent?: 'ink' | 'coral';
}

interface Props {
  title: string;
  subtitle?: string;
  tabs: BreakdownTab[];
}

export default function BreakdownCard({ title, subtitle, tabs }: Props) {
  const [activeId, setActiveId] = useState(tabs[0]?.id ?? '');
  const current = tabs.find((t) => t.id === activeId) ?? tabs[0]!;
  const maxCount = current.items[0]?.count ?? 1;
  const barBg = current.accent === 'coral' ? 'bg-coral/22' : 'bg-sand';

  return (
    <section className="flex flex-col rounded-2xl border border-rule bg-cream p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl">{title}</h2>
          {subtitle && <p className="mt-0.5 text-sm text-on-ground-soft">{subtitle}</p>}
        </div>

        {tabs.length > 1 && (
          <div className="inline-flex flex-wrap rounded-full bg-sand p-0.5" role="tablist" aria-label={title}>
            {tabs.map((tab) => {
              const selected = tab.id === current.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveId(tab.id)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                    selected ? 'bg-ink text-cream' : 'text-ink-soft hover:text-ink'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {current.items.length === 0 ? (
        <div className="grid flex-1 place-items-center py-10 text-center">
          <p className="max-w-[26ch] text-sm text-on-ground-soft">
            {current.emptyText ?? 'Sem registros para este filtro no período selecionado.'}
          </p>
        </div>
      ) : (
        <ul className="mt-4 flex flex-1 flex-col gap-2" aria-label={`${title} — ${current.label}`}>
          {current.items.map((item) => {
            const widthPct = Math.max(4, Math.round((item.count / Math.max(1, maxCount)) * 100));
            return (
              <li key={item.key} className="relative overflow-hidden rounded-xl border border-rule/60">
                <div
                  className={`pointer-events-none absolute inset-y-0 left-0 ${barBg} transition-[width] duration-500 ease-out-expo`}
                  style={{ width: `${widthPct}%` }}
                  aria-hidden="true"
                />
                <div className="relative flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
                  <span className="min-w-0 truncate font-medium text-ink" title={item.label}>
                    {item.label}
                  </span>
                  <span className="flex shrink-0 items-baseline gap-2 tabular-nums">
                    <span className="font-semibold text-ink">{item.count.toLocaleString('pt-BR')}</span>
                    <span className="w-11 text-right text-xs text-ink-soft">
                      {item.share.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%
                    </span>
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {current.items.length > 0 && (
        <p className="mt-3 text-right text-xs text-on-ground-soft">
          Contagem em {current.unit}
        </p>
      )}
    </section>
  );
}
