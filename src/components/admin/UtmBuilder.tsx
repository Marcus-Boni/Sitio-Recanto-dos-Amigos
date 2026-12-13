import { useCallback, useEffect, useMemo, useState, type SyntheticEvent } from 'react';
import { Check, Copy, ExternalLink, Link2, Plus, Trash2 } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import type { ShortLink, ShortLinkTarget } from '@/lib/analytics/links';

const PRESETS = [
  { label: 'Bio do Instagram', slug: 'bio', target: '/' as ShortLinkTarget, source: 'instagram', medium: 'bio', campaign: 'perfil_oficial' },
  { label: 'Stories', slug: 'stories', target: '/' as ShortLinkTarget, source: 'instagram', medium: 'stories', campaign: 'fim_de_semana' },
  { label: 'Status WhatsApp', slug: 'wpp', target: '/' as ShortLinkTarget, source: 'whatsapp', medium: 'status', campaign: 'divulgacao' },
  { label: 'Perfil Google', slug: 'google', target: '/' as ShortLinkTarget, source: 'google', medium: 'perfil_empresa', campaign: 'maps' },
] as const;

const TARGET_OPTIONS: readonly { value: ShortLinkTarget; label: string }[] = [
  { value: '/', label: 'Página inicial (/)' },
  { value: '/sobre/', label: 'Sobre (/sobre/)' },
  { value: '/contato/', label: 'Contato (/contato/)' },
];

const SITE_ORIGIN = 'https://sitiorecantodosamigos.com.br';

const DEMO_INITIAL_LINKS: ShortLink[] = [
  {
    slug: 'bio',
    target: '/',
    source: 'instagram',
    medium: 'bio',
    campaign: 'perfil_oficial',
    label: 'Bio do Instagram',
    createdAt: Date.now() - 86_400_000 * 3,
  },
  {
    slug: 'wpp',
    target: '/',
    source: 'whatsapp',
    medium: 'status',
    campaign: 'divulgacao',
    label: 'Status WhatsApp',
    createdAt: Date.now() - 86_400_000,
  },
];

function slugifyToken(value: string, separator: '-' | '_'): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(separator === '-' ? /[^a-z0-9-]+/g : /[^a-z0-9_-]+/g, separator)
    .replace(separator === '-' ? /-+/g : /_+/g, separator)
    .replace(separator === '-' ? /^-+|-+$/g : /^_+|_+$/g, '')
    .slice(0, separator === '-' ? 32 : 48);
}

interface Props {
  demoMode?: boolean;
}

export default function UtmBuilder({ demoMode = false }: Props) {
  const [slug, setSlug] = useState('bio');
  const [target, setTarget] = useState<ShortLinkTarget>('/');
  const [source, setSource] = useState('instagram');
  const [medium, setMedium] = useState('bio');
  const [campaign, setCampaign] = useState('perfil_oficial');

  const [links, setLinks] = useState<ShortLink[]>(demoMode ? DEMO_INITIAL_LINKS : []);
  const [loadingLinks, setLoadingLinks] = useState(!demoMode);
  const [saving, setSaving] = useState(false);
  const [deletingSlug, setDeletingSlug] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadLinks = useCallback(async () => {
    if (demoMode) {
      setLinks(DEMO_INITIAL_LINKS);
      setLoadingLinks(false);
      return;
    }
    setLoadingLinks(true);
    try {
      const res = await fetch('/api/admin/links', { credentials: 'same-origin', cache: 'no-store' });
      if (!res.ok) return;
      const body = (await res.json()) as { links?: ShortLink[] };
      setLinks(Array.isArray(body.links) ? body.links : []);
    } finally {
      setLoadingLinks(false);
    }
  }, [demoMode]);

  useEffect(() => {
    void loadLinks();
  }, [loadLinks]);

  const cleanSlug = useMemo(() => slugifyToken(slug, '-'), [slug]);
  const shortPreviewUrl = cleanSlug ? `${SITE_ORIGIN}/r/${cleanSlug}` : `${SITE_ORIGIN}/r/seu-apelido`;

  const longUtmUrl = useMemo(() => {
    const url = new URL(target, SITE_ORIGIN);
    const s = slugifyToken(source, '_');
    const m = slugifyToken(medium, '_');
    const c = slugifyToken(campaign, '_');
    if (s) url.searchParams.set('utm_source', s);
    if (m) url.searchParams.set('utm_medium', m);
    if (c) url.searchParams.set('utm_campaign', c);
    return url.toString();
  }, [target, source, medium, campaign]);

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 2200);
    } catch {
      // Fallback silencioso
    }
  }

  async function handleSave(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setFeedback(null);

    if (cleanSlug.length < 2) {
      setFeedback({ tone: 'error', text: 'Use um apelido curto com pelo menos 2 caracteres (ex.: ig, bio, wpp).' });
      return;
    }
    const cleanSource = slugifyToken(source, '_');
    if (!cleanSource) {
      setFeedback({ tone: 'error', text: 'Informe a origem (ex.: instagram, whatsapp, google).' });
      return;
    }

    const payload = {
      slug: cleanSlug,
      target,
      source: cleanSource,
      medium: slugifyToken(medium, '_') || undefined,
      campaign: slugifyToken(campaign, '_') || undefined,
    };

    if (demoMode) {
      const created: ShortLink = { ...payload, createdAt: Date.now() };
      setLinks((prev) => [created, ...prev.filter((item) => item.slug !== created.slug)]);
      setFeedback({ tone: 'ok', text: `Link curto /r/${created.slug} pronto (modo demonstração).` });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/admin/links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify(payload),
      });
      const body = (await res.json().catch(() => null)) as { link?: ShortLink; error?: string } | null;
      if (!res.ok || !body?.link) {
        setFeedback({ tone: 'error', text: body?.error ?? 'Não foi possível salvar o link curto agora.' });
        return;
      }
      const saved = body.link;
      setLinks((prev) => [saved, ...prev.filter((item) => item.slug !== saved.slug)]);
      setFeedback({ tone: 'ok', text: `Link curto ${SITE_ORIGIN}/r/${saved.slug} salvo e ativo.` });
      void copyText(`saved-${saved.slug}`, `${SITE_ORIGIN}/r/${saved.slug}`);
    } catch {
      setFeedback({ tone: 'error', text: 'Erro de conexão ao salvar o link curto.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(targetSlug: string) {
    if (deletingSlug) return;
    setFeedback(null);
    if (demoMode) {
      setLinks((prev) => prev.filter((item) => item.slug !== targetSlug));
      return;
    }
    setDeletingSlug(targetSlug);
    try {
      const res = await fetch(`/api/admin/links?slug=${encodeURIComponent(targetSlug)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      if (!res.ok) {
        setFeedback({ tone: 'error', text: 'Não foi possível remover este link agora.' });
        return;
      }
      setLinks((prev) => prev.filter((item) => item.slug !== targetSlug));
    } finally {
      setDeletingSlug(null);
    }
  }

  return (
    <section aria-labelledby="utm-title" className="rounded-2xl border border-rule bg-cream p-5 sm:p-6">
      <div className="flex items-center gap-2">
        <Link2 className="size-4 text-coral-deep" aria-hidden="true" />
        <h2 id="utm-title" className="font-display text-xl">
          Links curtos e rastreáveis
        </h2>
      </div>
      <p className="mt-1 text-sm text-on-ground-soft">
        Crie links curtos no próprio domínio (<code className="rounded bg-sand px-1 py-0.5 text-xs text-ink">/r/apelido</code>) para divulgar no Instagram, Google ou WhatsApp. Ao abrir, o site registra a campanha e limpa os parâmetros da barra de endereço automaticamente.
      </p>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => {
              setSlug(p.slug);
              setTarget(p.target);
              setSource(p.source);
              setMedium(p.medium);
              setCampaign(p.campaign);
              setFeedback(null);
            }}
            className="rounded-full border border-rule bg-sand/60 px-3 py-1 text-xs font-semibold text-ink transition-colors hover:bg-sand"
          >
            {p.label}
          </button>
        ))}
      </div>

      <form onSubmit={handleSave} className="mt-4 space-y-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-xs font-semibold text-ink-soft">
            Apelido curto (/r/…)
            <div className="flex h-9 items-center overflow-hidden rounded-lg border border-input bg-cream focus-within:border-coral-deep">
              <span className="bg-sand/70 px-2.5 py-2 text-xs font-medium text-ink-soft select-none">/r/</span>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="bio"
                required
                className="h-full min-w-0 flex-1 bg-transparent px-2.5 text-sm font-normal text-ink outline-none"
              />
            </div>
          </label>

          <label className="grid gap-1 text-xs font-semibold text-ink-soft">
            Página de destino
            <select
              value={target}
              onChange={(e) => setTarget(e.target.value as ShortLinkTarget)}
              className="h-9 rounded-lg border border-input bg-cream px-2.5 text-sm font-normal text-ink outline-none focus:border-coral-deep"
            >
              {TARGET_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="grid gap-1 text-xs font-semibold text-ink-soft">
            Origem (source)
            <input
              type="text"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="instagram"
              required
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
              placeholder="perfil_oficial"
              className="h-9 rounded-lg border border-input bg-cream px-3 text-sm font-normal text-ink outline-none focus:border-coral-deep"
            />
          </label>
        </div>

        <div className="flex flex-col gap-2.5 rounded-xl bg-sand/70 p-3 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold tracking-wide text-ink-soft uppercase">Link curto</p>
            <code className="block break-all text-sm font-semibold text-ink">{shortPreviewUrl}</code>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={saving}
              className={`${buttonVariants({ variant: 'cta', size: 'pill' })} h-9 px-4 text-xs`}
            >
              <Plus className="size-3.5" aria-hidden="true" />
              {saving ? 'Salvando…' : 'Salvar link curto'}
            </button>
            <button
              type="button"
              onClick={() => void copyText('long', longUtmUrl)}
              title={longUtmUrl}
              className="inline-flex h-9 items-center gap-1.5 rounded-full border border-rule bg-cream px-3 text-xs font-semibold text-ink transition-colors hover:bg-sand"
            >
              {copiedKey === 'long' ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
              {copiedKey === 'long' ? 'UTM copiado' : 'Copiar UTM'}
            </button>
          </div>
        </div>

        {feedback && (
          <p
            role={feedback.tone === 'error' ? 'alert' : 'status'}
            className={`rounded-xl px-3.5 py-2 text-xs font-medium ${
              feedback.tone === 'error' ? 'bg-coral/20 text-coral-deep' : 'bg-ink/10 text-ink'
            }`}
          >
            {feedback.text}
          </p>
        )}
      </form>

      {/* Lista de links curtos ativos */}
      <div className="mt-5 border-t border-rule pt-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold tracking-wide text-ink-soft uppercase">
            Links curtos ativos ({links.length})
          </h3>
        </div>

        {loadingLinks ? (
          <p className="py-4 text-xs text-ink-soft">Carregando links curtos…</p>
        ) : links.length === 0 ? (
          <p className="py-4 text-xs text-ink-soft">
            Nenhum link curto salvo ainda. Escolha um atalho acima (ex.: <strong>Bio do Instagram</strong>) e clique em{' '}
            <strong>Salvar link curto</strong>.
          </p>
        ) : (
          <ul className="mt-2.5 divide-y divide-rule">
            {links.map((item) => {
              const fullShort = `${SITE_ORIGIN}/r/${item.slug}`;
              const copyId = `saved-${item.slug}`;
              const isCopied = copiedKey === copyId;
              const tags = [item.source, item.medium, item.campaign].filter(Boolean).join(' · ');
              return (
                <li key={item.slug} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-ink">
                      /r/{item.slug}
                      {item.target !== '/' && (
                        <span className="ml-1.5 text-xs font-normal text-ink-soft">→ {item.target}</span>
                      )}
                    </p>
                    <p className="truncate text-xs text-ink-soft">{tags}</p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void copyText(copyId, fullShort)}
                      className="inline-flex h-8 items-center gap-1 rounded-full border border-rule bg-cream px-3 text-xs font-semibold text-ink transition-colors hover:bg-sand"
                    >
                      {isCopied ? <Check className="size-3.5" aria-hidden="true" /> : <Copy className="size-3.5" aria-hidden="true" />}
                      {isCopied ? 'Copiado' : 'Copiar'}
                    </button>
                    <a
                      href={fullShort}
                      target="_blank"
                      rel="noopener"
                      aria-label={`Testar ${fullShort}`}
                      className="grid size-8 place-items-center rounded-full border border-rule bg-cream text-ink-soft transition-colors hover:bg-sand hover:text-ink"
                    >
                      <ExternalLink className="size-3.5" aria-hidden="true" />
                    </a>
                    <button
                      type="button"
                      onClick={() => void handleDelete(item.slug)}
                      disabled={deletingSlug === item.slug}
                      aria-label={`Excluir link /r/${item.slug}`}
                      className="grid size-8 place-items-center rounded-full border border-rule bg-cream text-ink-soft transition-colors hover:border-coral-deep/40 hover:bg-coral/15 hover:text-coral-deep disabled:opacity-50"
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
