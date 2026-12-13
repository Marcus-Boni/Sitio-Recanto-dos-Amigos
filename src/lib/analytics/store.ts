// Camada de persistência sobre Netlify Blobs (com adaptador em memória para testes unitários).
// Estratégia sem condição de corrida:
// - Eventos do dia corrente gravam 1 blob imutável por evento: `raw/YYYY-MM-DD/<ts>-<rand>.json`
// - Sal diário descartável fica em `salts/YYYY-MM-DD` e é removido automaticamente quando o dia fecha
// - Dias fechados são compactados em `daily/YYYY-MM-DD.json` (sem nenhum hash de visitante) e seus
//   blobs `raw/YYYY-MM-DD/*` são apagados logo após a gravação segura do resumo.
import { aggregateRawEvents, createEmptyDailySummary, mergeDailySummaries } from './aggregate.ts';
import { generateSalt, randomHex } from './crypto.ts';
import { listDateRange, shiftDate } from './parser.ts';
import type { DailySummary, RangeKey, RawAnalyticsEvent } from './types.ts';

export const ANALYTICS_STORE_NAME = 'sitio-analytics';

export interface BlobStoreAdapter {
  getText(key: string): Promise<string | null>;
  getJSON<T>(key: string): Promise<T | null>;
  setText(key: string, value: string, options?: { onlyIfNew?: boolean }): Promise<{ modified: boolean }>;
  setJSON(key: string, value: unknown): Promise<void>;
  delete(key: string): Promise<void>;
  listKeys(prefix: string): Promise<string[]>;
}

/** Adaptador em memória com semântica idêntica ao Netlify Blobs (para testes sem rede). */
export class MemoryBlobStore implements BlobStoreAdapter {
  readonly data = new Map<string, string>();

  async getText(key: string): Promise<string | null> {
    return this.data.get(key) ?? null;
  }

  async getJSON<T>(key: string): Promise<T | null> {
    const raw = this.data.get(key);
    if (raw === undefined) return null;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }

  async setText(key: string, value: string, options?: { onlyIfNew?: boolean }): Promise<{ modified: boolean }> {
    if (options?.onlyIfNew && this.data.has(key)) return { modified: false };
    this.data.set(key, value);
    return { modified: true };
  }

  async setJSON(key: string, value: unknown): Promise<void> {
    this.data.set(key, JSON.stringify(value));
  }

  async delete(key: string): Promise<void> {
    this.data.delete(key);
  }

  async listKeys(prefix: string): Promise<string[]> {
    const out: string[] = [];
    for (const key of this.data.keys()) {
      if (key.startsWith(prefix)) out.push(key);
    }
    return out.sort();
  }
}

/** Cria o adaptador real conectado ao Netlify Blobs (somente no runtime Netlify Functions). */
export async function createNetlifyBlobStore(storeName = ANALYTICS_STORE_NAME): Promise<BlobStoreAdapter> {
  const { getStore } = await import('@netlify/blobs');
  const store = getStore({ name: storeName, consistency: 'strong' });

  return {
    async getText(key) {
      const value = await store.get(key, { type: 'text', consistency: 'strong' });
      return typeof value === 'string' ? value : null;
    },
    async getJSON<T>(key: string) {
      const value = await store.get(key, { type: 'json', consistency: 'strong' });
      return (value as T | null) ?? null;
    },
    async setText(key, value, options) {
      const result = await store.set(key, value, options?.onlyIfNew ? { onlyIfNew: true } : undefined);
      return { modified: result?.modified ?? true };
    },
    async setJSON(key, value) {
      await store.setJSON(key, value);
    },
    async delete(key) {
      await store.delete(key);
    },
    async listKeys(prefix) {
      const keys: string[] = [];
      for await (const page of store.list({ prefix, paginate: true })) {
        for (const item of page.blobs) keys.push(item.key);
      }
      return keys.sort();
    },
  };
}

/**
 * Obtém (ou cria com segurança contra corrida) o sal aleatório do dia `YYYY-MM-DD`.
 * Ao criar um novo sal, apaga sais de dias anteriores (garantia técnica de não-rastreabilidade entre dias).
 */
export async function getOrCreateDailySalt(store: BlobStoreAdapter, date: string): Promise<string> {
  const key = `salts/${date}`;
  const existing = await store.getText(key);
  if (existing) return existing;

  const candidate = generateSalt();
  const { modified } = await store.setText(key, candidate, { onlyIfNew: true });
  if (!modified) {
    const winner = await store.getText(key);
    if (winner) return winner;
  }

  // Limpeza best-effort de sais de dias anteriores
  try {
    const allSalts = await store.listKeys('salts/');
    const expired = allSalts.filter((k) => k < key);
    await runInBatches(expired, 10, (k) => store.delete(k));
  } catch {
    // Limpeza silenciosa: será repetida na próxima compactação
  }

  return candidate;
}

/** Grava um evento imutável no dia correspondente (sem sobrescrever outros eventos simultâneos). */
export async function appendRawEvent(store: BlobStoreAdapter, event: RawAnalyticsEvent): Promise<string> {
  const suffix = randomHex(4);
  const key = `raw/${event.d}/${String(event.t).padStart(14, '0')}-${suffix}.json`;
  await store.setJSON(key, event);
  return key;
}

async function runInBatches<T, R>(items: readonly T[], concurrency: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = [];
  for (let i = 0; i < items.length; i += concurrency) {
    const chunk = items.slice(i, i + concurrency);
    const settled = await Promise.all(chunk.map(fn));
    results.push(...settled);
  }
  return results;
}

async function readRawEventsForKeys(store: BlobStoreAdapter, keys: readonly string[]): Promise<RawAnalyticsEvent[]> {
  const loaded = await runInBatches(keys, 25, (key) => store.getJSON<RawAnalyticsEvent>(key));
  return loaded.filter((ev): ev is RawAnalyticsEvent => ev !== null && typeof ev === 'object');
}

/**
 * Compacta qualquer dia fechado (`date < today`) que ainda possua eventos em `raw/YYYY-MM-DD/*`,
 * gerando ou mesclando `daily/YYYY-MM-DD.json`, apagando os blobs brutos e o sal expirado.
 */
export async function compactClosedDays(store: BlobStoreAdapter, today: string, maxDaysPerRun = 14): Promise<number> {
  const rawKeys = await store.listKeys('raw/');
  const byDate = new Map<string, string[]>();

  for (const key of rawKeys) {
    // formato: raw/YYYY-MM-DD/<file>.json
    const date = key.slice(4, 14);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date >= today) continue;
    const list = byDate.get(date);
    if (list) list.push(key);
    else byDate.set(date, [key]);
  }

  const closedDates = [...byDate.keys()].sort().slice(0, maxDaysPerRun);
  let compactedCount = 0;

  for (const date of closedDates) {
    const keys = byDate.get(date)!;
    const events = await readRawEventsForKeys(store, keys);
    const aggregated = aggregateRawEvents(date, events);
    const dailyKey = `daily/${date}.json`;
    const existing = await store.getJSON<DailySummary>(dailyKey);
    const finalSummary = existing ? mergeDailySummaries(existing, aggregated) : aggregated;

    await store.setJSON(dailyKey, finalSummary);
    await runInBatches(keys, 25, (k) => store.delete(k));
    await store.delete(`salts/${date}`).catch(() => {});
    compactedCount += 1;
  }

  return compactedCount;
}

export function resolveRangeDates(range: RangeKey, today: string): {
  currentDates: string[];
  previousDates: string[];
} {
  const spanDays = range === 'today' ? 1 : range === '7d' ? 7 : range === '30d' ? 30 : 90;
  const currentFrom = shiftDate(today, -(spanDays - 1));
  const previousTo = shiftDate(currentFrom, -1);
  const previousFrom = shiftDate(previousTo, -(spanDays - 1));
  return {
    currentDates: listDateRange(currentFrom, today),
    previousDates: listDateRange(previousFrom, previousTo),
  };
}

/**
 * Carrega os dias do período atual + período anterior (para deltas) e os eventos brutos de hoje.
 * Dispara compactação automática de dias fechados antes de ler os resumos diários.
 */
export async function loadAnalyticsRange(
  store: BlobStoreAdapter,
  range: RangeKey,
  today: string,
): Promise<{
  currentDays: DailySummary[];
  previousDays: DailySummary[];
  rawToday: RawAnalyticsEvent[];
}> {
  await compactClosedDays(store, today);

  const { currentDates, previousDates } = resolveRangeDates(range, today);
  const todayRawKeys = await store.listKeys(`raw/${today}/`);
  const rawToday = await readRawEventsForKeys(store, todayRawKeys);
  const todaySummaryFromRaw = aggregateRawEvents(today, rawToday);

  const uniquePastDates = [...new Set([...currentDates, ...previousDates])].filter((d) => d < today);
  const loadedPast = await runInBatches(uniquePastDates, 20, async (date) => {
    const stored = await store.getJSON<DailySummary>(`daily/${date}.json`);
    return [date, stored ?? createEmptyDailySummary(date)] as const;
  });
  const byDate = new Map<string, DailySummary>(loadedPast);

  // Caso exista resumo parcial gravado para hoje, soma com os eventos brutos restantes
  const storedToday = await store.getJSON<DailySummary>(`daily/${today}.json`);
  byDate.set(today, storedToday ? mergeDailySummaries(storedToday, todaySummaryFromRaw) : todaySummaryFromRaw);

  return {
    currentDays: currentDates.map((d) => byDate.get(d) ?? createEmptyDailySummary(d)),
    previousDays: previousDates.map((d) => byDate.get(d) ?? createEmptyDailySummary(d)),
    rawToday,
  };
}
