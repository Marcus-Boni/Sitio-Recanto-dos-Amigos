// Coletor first-party leve e sem cookies para o Sítio Recanto dos Amigos.
// Zero cookies, zero localStorage, zero sessionStorage, zero fingerprinting.
// Envia eventos apenas para /api/analytics no próprio domínio via sendBeacon / keepalive.
import type { LandingSection, TrackEventName } from '@/lib/analytics/types';

const ENDPOINT = '/api/analytics';
const SECTION_ORDER: readonly [string, LandingSection][] = [
  ['#dia', 'dia'],
  ['#avaliacoes', 'avaliacoes'],
  ['#casa', 'casa'],
  ['#tem', 'tem'],
  ['#galeria', 'galeria'],
  ['#chegar', 'chegar'],
  ['[data-finale]', 'rodape'],
];

function isDisabled(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return true;
  if (navigator.webdriver) return true;
  if (window.location.pathname.startsWith('/admin')) return true;
  if (document.documentElement.dataset.analyticsDisabled === 'true') return true;
  return false;
}

function currentPath(): string {
  const override = document.documentElement.dataset.analyticsPath;
  if (override) return override;
  return window.location.pathname || '/';
}

function send(payload: Record<string, unknown>): void {
  if (isDisabled()) return;
  const body = JSON.stringify(payload);
  try {
    if (typeof navigator.sendBeacon === 'function') {
      const ok = navigator.sendBeacon(ENDPOINT, new Blob([body], { type: 'application/json' }));
      if (ok) return;
    }
    void fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
      credentials: 'same-origin',
    }).catch(() => {});
  } catch {
    // Nunca quebra a experiência do visitante se o navegador bloquear o envio.
  }
}

/** Dispara um evento de interação/conversão (usado pelas ilhas React e pelo listener delegado). */
export function trackEvent(name: TrackEventName, place?: string): void {
  if (isDisabled()) return;
  send({
    k: 'ev',
    p: currentPath(),
    en: name,
    ...(place ? { ep: place } : {}),
  });
}

const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'] as const;

function readAndCleanUtm(): Record<string, string> | undefined {
  try {
    const params = new URLSearchParams(window.location.search);
    const source = params.get('utm_source')?.trim();
    const medium = params.get('utm_medium')?.trim();
    const campaign = params.get('utm_campaign')?.trim();

    let hadUtm = false;
    for (const key of UTM_KEYS) {
      if (params.has(key)) {
        params.delete(key);
        hadUtm = true;
      }
    }

    // Limpa os parâmetros UTM da barra de endereço mantendo o resto da URL e o hash.
    if (hadUtm && typeof window.history?.replaceState === 'function') {
      const qs = params.toString();
      const cleanUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash}`;
      window.history.replaceState(window.history.state, '', cleanUrl);
    }

    if (!source && !medium && !campaign) return undefined;
    return {
      ...(source ? { source } : {}),
      ...(medium ? { medium } : {}),
      ...(campaign ? { campaign } : {}),
    };
  } catch {
    return undefined;
  }
}

function inferPagePlace(path: string): string {
  if (path === '/sobre/') return 'pagina_sobre';
  if (path === '/contato/') return 'pagina_contato';
  if (path === '/privacidade/') return 'pagina_privacidade';
  if (path === '/404') return 'pagina_404';
  return 'pagina';
}

function inferLinkEvent(anchor: HTMLAnchorElement): { name: TrackEventName; place: string } | null {
  const href = anchor.getAttribute('href') ?? '';
  if (!href) return null;
  const fallbackPlace = inferPagePlace(currentPath());
  if (href.includes('wa.me/')) return { name: 'whatsapp_click', place: fallbackPlace };
  if (href.startsWith('tel:')) return { name: 'phone_click', place: fallbackPlace };
  if (href.includes('instagram.com')) return { name: 'instagram_click', place: fallbackPlace };
  if (href.includes('google.com/maps')) return { name: 'maps_click', place: fallbackPlace };
  if (href.includes('waze.com')) return { name: 'waze_click', place: fallbackPlace };
  if (href.includes('g.co/kgs/')) return { name: 'reviews_click', place: fallbackPlace };
  return null;
}

let initialized = false;

export function initAnalytics(): void {
  if (initialized || isDisabled()) return;
  initialized = true;

  // Lê os UTMs na carga imediata e já limpa a barra de endereço antes do envio ocioso.
  const initialUtm = readAndCleanUtm();

  const sendPageview = () => {
    send({
      k: 'pv',
      p: currentPath(),
      ref: document.referrer || undefined,
      ...(initialUtm ? { utm: initialUtm } : {}),
      vw: window.innerWidth,
    });
  };

  const schedulePageview = () => {
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number })
      .requestIdleCallback;
    if (typeof idle === 'function') idle(sendPageview, { timeout: 1500 });
    else window.setTimeout(sendPageview, 150);
  };

  // Aguarda ativação real caso a página tenha sido pré-renderizada especulativamente
  if ((document.visibilityState as string) === 'prerender') {
    document.addEventListener(
      'visibilitychange',
      () => {
        if ((document.visibilityState as string) !== 'prerender') schedulePageview();
      },
      { once: true },
    );
  } else {
    schedulePageview();
  }

  // Listener delegado único para cliques em CTAs com [data-track] ou links externos de contato
  document.addEventListener(
    'click',
    (event) => {
      const target = event.target as Element | null;
      if (!target) return;

      const explicit = target.closest<HTMLElement>('[data-track]');
      if (explicit) {
        const name = explicit.dataset.track as TrackEventName | undefined;
        if (name) trackEvent(name, explicit.dataset.trackPlace);
        return;
      }

      const anchor = target.closest<HTMLAnchorElement>('a[href]');
      if (!anchor) return;
      const inferred = inferLinkEvent(anchor);
      if (inferred) trackEvent(inferred.name, inferred.place);
    },
    { passive: true },
  );

  // Engajamento: tempo ativo visível + profundidade máxima de rolagem + seção mais distante na home
  let visibleSince = document.visibilityState === 'visible' ? performance.now() : null;
  let activeMs = 0;
  let maxScroll = 0;
  let maxSectionIdx = currentPath() === '/' ? 0 : -1;
  let engagementSent = false;

  const updateScroll = () => {
    const doc = document.documentElement;
    const total = doc.scrollHeight - window.innerHeight;
    if (total <= 0) {
      maxScroll = Math.max(maxScroll, 100);
      return;
    }
    const pct = Math.min(100, Math.max(0, Math.round((window.scrollY / total) * 100)));
    if (pct > maxScroll) maxScroll = pct;
  };

  let scrollTicking = false;
  window.addEventListener(
    'scroll',
    () => {
      if (scrollTicking) return;
      scrollTicking = true;
      window.requestAnimationFrame(() => {
        scrollTicking = false;
        updateScroll();
      });
    },
    { passive: true },
  );

  if (currentPath() === '/' && typeof IntersectionObserver !== 'undefined') {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const idx = Number((entry.target as HTMLElement).dataset.analyticsSecIdx);
          if (Number.isFinite(idx) && idx > maxSectionIdx) maxSectionIdx = idx;
        }
      },
      { threshold: 0.2 },
    );

    SECTION_ORDER.forEach(([selector], idx) => {
      const el = document.querySelector<HTMLElement>(selector);
      if (!el) return;
      el.dataset.analyticsSecIdx = String(idx);
      observer.observe(el);
    });
  }

  const flushEngagement = () => {
    if (engagementSent) return;
    if (visibleSince !== null) {
      activeMs += performance.now() - visibleSince;
      visibleSince = null;
    }
    updateScroll();
    const sec = Math.min(1800, Math.round(activeMs / 1000));
    if (sec < 2 && maxScroll < 10 && maxSectionIdx <= 0) return;

    engagementSent = true;
    send({
      k: 'eng',
      p: currentPath(),
      sec,
      sd: maxScroll,
      ...(maxSectionIdx >= 0 ? { ms: SECTION_ORDER[maxSectionIdx]![1] } : {}),
    });
  };

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      flushEngagement();
    } else if (!engagementSent && visibleSince === null) {
      visibleSince = performance.now();
    }
  });

  window.addEventListener('pagehide', flushEngagement, { once: true });
}
