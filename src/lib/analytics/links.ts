// Links curtos próprios (/r/<slug>) salvos no Netlify Blobs (`links/<slug>.json`).
// Apenas destinos internos permitidos (sem open redirect) e limpeza automática dos UTM no navegador.
import type { BlobStoreAdapter } from './store.ts';

export const ALLOWED_SHORTLINK_TARGETS = ['/', '/sobre/', '/contato/', '/privacidade/'] as const;
export type ShortLinkTarget = (typeof ALLOWED_SHORTLINK_TARGETS)[number];

const ALLOWED_TARGETS_SET = new Set<string>(ALLOWED_SHORTLINK_TARGETS);

export interface ShortLink {
  slug: string;
  target: ShortLinkTarget;
  source: string;
  medium?: string;
  campaign?: string;
  label?: string;
  createdAt: number;
}

export function sanitizeSlug(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const normalized = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (normalized.length < 2 || normalized.length > 32) return null;
  if (!/^[a-z0-9][a-z0-9-]{0,30}[a-z0-9]$/.test(normalized)) return null;
  return normalized;
}

function sanitizeParam(raw: unknown, maxLen = 48): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const cleaned = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9._\- ]+/g, '')
    .replace(/\s+/g, '_')
    .slice(0, maxLen);
  return cleaned || undefined;
}

export function sanitizeShortLinkInput(
  raw: unknown,
  nowMs = Date.now(),
): { link: ShortLink } | { error: string } {
  if (!raw || typeof raw !== 'object') return { error: 'Dados inválidos.' };
  const obj = raw as Record<string, unknown>;

  const slug = sanitizeSlug(obj.slug);
  if (!slug) {
    return { error: 'O apelido precisa ter entre 2 e 32 caracteres (letras, números ou hífen).' };
  }

  const rawTarget = typeof obj.target === 'string' ? obj.target.trim().toLowerCase() : '/';
  const normalizedTarget = rawTarget === '' || rawTarget === '/' ? '/' : rawTarget.endsWith('/') ? rawTarget : `${rawTarget}/`;
  if (!ALLOWED_TARGETS_SET.has(normalizedTarget)) {
    return { error: 'Destino não permitido. Use uma página interna do site.' };
  }

  const source = sanitizeParam(obj.source, 40);
  if (!source) {
    return { error: 'Informe a origem (ex.: instagram, whatsapp, google).' };
  }

  const medium = sanitizeParam(obj.medium, 40);
  const campaign = sanitizeParam(obj.campaign, 60);
  const label =
    typeof obj.label === 'string' && obj.label.trim() ? obj.label.trim().slice(0, 60) : undefined;

  return {
    link: {
      slug,
      target: normalizedTarget as ShortLinkTarget,
      source,
      ...(medium ? { medium } : {}),
      ...(campaign ? { campaign } : {}),
      ...(label ? { label } : {}),
      createdAt: nowMs,
    },
  };
}

/** Monta a URL final de redirecionamento no próprio domínio com os parâmetros UTM. */
export function buildShortLinkDestination(origin: string, link: ShortLink): string {
  const url = new URL(link.target, origin);
  url.searchParams.set('utm_source', link.source);
  if (link.medium) url.searchParams.set('utm_medium', link.medium);
  if (link.campaign) url.searchParams.set('utm_campaign', link.campaign);
  return url.toString();
}

const linkKey = (slug: string) => `links/${slug}.json`;

export async function getShortLink(store: BlobStoreAdapter, rawSlug: string): Promise<ShortLink | null> {
  const slug = sanitizeSlug(rawSlug);
  if (!slug) return null;
  const item = await store.getJSON<ShortLink>(linkKey(slug));
  if (!item || !ALLOWED_TARGETS_SET.has(item.target)) return null;
  return item;
}

export async function saveShortLink(store: BlobStoreAdapter, link: ShortLink): Promise<void> {
  await store.setJSON(linkKey(link.slug), link);
}

export async function deleteShortLink(store: BlobStoreAdapter, rawSlug: string): Promise<boolean> {
  const slug = sanitizeSlug(rawSlug);
  if (!slug) return false;
  await store.delete(linkKey(slug));
  return true;
}

export async function listShortLinks(store: BlobStoreAdapter): Promise<ShortLink[]> {
  const keys = await store.listKeys('links/');
  if (keys.length === 0) return [];
  const loaded = await Promise.all(keys.map((k) => store.getJSON<ShortLink>(k)));
  return loaded
    .filter((item): item is ShortLink => Boolean(item && typeof item.slug === 'string' && ALLOWED_TARGETS_SET.has(item.target)))
    .sort((a, b) => b.createdAt - a.createdAt || a.slug.localeCompare(b.slug));
}
