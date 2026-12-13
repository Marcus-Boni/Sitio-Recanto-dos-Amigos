import { MessageCircle } from 'lucide-react';
import type { FunnelStep } from '@/lib/analytics/types';

interface Props {
  steps: FunnelStep[];
}

export default function FunnelCard({ steps }: Props) {
  const hasTraffic = steps.some((s) => s.visitors > 0);

  return (
    <section aria-labelledby="funnel-title" className="rounded-2xl border border-rule bg-cream p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 id="funnel-title" className="font-display text-xl sm:text-2xl">
            Jornada na página inicial
          </h2>
          <p className="mt-0.5 text-sm text-on-ground-soft">
            Até onde os visitantes avançam na história do dia até chamar no WhatsApp
          </p>
        </div>
      </div>

      {!hasTraffic ? (
        <div className="grid py-12 text-center">
          <p className="text-sm text-on-ground-soft">O funil aparece assim que houver visitas na página inicial.</p>
        </div>
      ) : (
        <ol className="mt-5 space-y-2.5">
          {steps.map((step, idx) => {
            const isGoal = step.key === 'whatsapp';
            const barPct = step.visitors > 0 ? Math.max(4, Math.min(100, step.rate)) : 0;
            return (
              <li key={step.key}>
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className={`inline-flex items-center gap-2 font-medium ${isGoal ? 'text-coral-deep font-semibold' : 'text-ink'}`}>
                    <span
                      className={`grid size-5 shrink-0 place-items-center rounded-full text-[11px] font-semibold tabular-nums ${
                        isGoal ? 'bg-coral text-ink' : 'bg-sand text-ink-soft'
                      }`}
                    >
                      {isGoal ? <MessageCircle className="size-3" aria-hidden="true" /> : idx + 1}
                    </span>
                    {step.label}
                  </span>
                  <span className="flex shrink-0 items-baseline gap-2.5 tabular-nums">
                    <span className={`font-semibold ${isGoal ? 'text-coral-deep' : 'text-ink'}`}>
                      {step.visitors.toLocaleString('pt-BR')}
                    </span>
                    <span className="w-12 text-right text-xs text-ink-soft">
                      {step.rate.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%
                    </span>
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-sand/75">
                  <div
                    className={`h-full rounded-full transition-[width] duration-700 ease-out-expo ${
                      isGoal ? 'bg-coral' : 'bg-ink/80'
                    }`}
                    style={{ width: `${barPct}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
