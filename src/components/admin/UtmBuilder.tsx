import { useMemo, useState } from 'react';
import { Check, Copy, Link2 } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';

const PRESETS = [
  { label: 'Bio do Instagram', source: 'instagram', medium: 'bio', campaign: 'perfil_oficial' },
  { label: 'Stories', source: 'instagram', medium: 'stories', campaign: 'fim_de_semana' },
  { label: 'Status WhatsApp', source: 'whatsapp', medium: 'status', campaign: 'divulgacao' },
  { label: 'Perfil Google', source: 'google', medium: 'perfil_empresa', campaign: 'maps' },
] as const;

const SITE_BASE = 'https://sitiorecantodosamigos.com.br/';

function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
}

export default function UtmBuilder() {
  const [source, setSource] = useState('instagram');
  const [medium, setMedium] = useState('bio');
  const [campaign, setCampaign] = useState('perfil_oficial');
  const [copied, setCopied] = useState(false);

  const builtUrl = useMemo(() => {
    const url = new URL(SITE_BASE);
    const s = slugify(source);
    const m = slugify(medium);
    const c = slugify(campaign);
    if (s) url.searchParams.set('utm_source', s);
    if (m) url.searchParams.set('utm_medium', m);
    if (c) url.searchParams.set('utm_campaign', c);
    return url.toString();
  }, [source, medium, campaign]);

  async function copyUrl() {
    try {
      await navigator.clipboard.writeText(builtUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback silencioso
    }
  }

  return (
    <section aria-labelledby="utm-title" className="rounded-2xl border border-rule bg-cream p-5 sm:p-6">
      <div className="flex items-center gap-2">
        <Link2 className="size-4 text-coral-deep" aria-hidden="true" />
        <h2 id="utm-title" className="font-display text-xl">
          Gerador de link rastreável
        </h2>
      </div>
      <p className="mt-1 text-sm text-on-ground-soft">
        Use estes links na bio do Instagram, no Google ou no status do WhatsApp para saber exatamente qual divulgação traz mais visitas.
      </p>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => {
              setSource(p.source);
              setMedium(p.medium);
              setCampaign(p.campaign);
              setCopied(false);
            }}
            className="rounded-full border border-rule bg-sand/60 px-3 py-1 text-xs font-semibold text-ink transition-colors hover:bg-sand"
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1 text-xs font-semibold text-ink-soft">
          Origem (source)
          <input
            type="text"
            value={source}
            onChange={(e) => setSource(e.target.value)}
            placeholder="instagram"
            className="h-9 rounded-lg border border-input bg-cream px-3 text-sm font-normal text-ink outline-none focus:border-coral-deep"
          />
        </label>
        <label className="grid gap-1 text-xs font-semibold text-ink-soft">
          Canal (medium)
          <input
            type="text"
            value={medium}
            onChange={(e) => setMedium(e.target.value)}
            placeholder="bio"
            className="h-9 rounded-lg border border-input bg-cream px-3 text-sm font-normal text-ink outline-none focus:border-coral-deep"
          />
        </label>
        <label className="grid gap-1 text-xs font-semibold text-ink-soft">
          Campanha (campaign)
          <input
            type="text"
            value={campaign}
            onChange={(e) => setCampaign(e.target.value)}
            placeholder="feriado_abril"
            className="h-9 rounded-lg border border-input bg-cream px-3 text-sm font-normal text-ink outline-none focus:border-coral-deep"
          />
        </label>
      </div>

      <div className="mt-4 flex flex-col gap-2.5 rounded-xl bg-sand/70 p-3 sm:flex-row sm:items-center">
        <code className="min-w-0 flex-1 break-all text-xs text-ink">{builtUrl}</code>
        <button
          type="button"
          onClick={copyUrl}
          className={`${buttonVariants({ variant: 'cta', size: 'pill' })} h-9 shrink-0 px-4 text-xs`}
        >
          {copied ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
          {copied ? 'Copiado' : 'Copiar link'}
        </button>
      </div>
    </section>
  );
}
