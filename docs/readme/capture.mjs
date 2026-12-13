// Captura determinística: relógio falso do Playwright (rAF, performance.now, Date) avançado
// quadro a quadro; a rolagem é dirigida pelo Lenis com uma curva própria.
// uso: node docs/readme/capture.mjs <largura>x<altura>[x<dpr>] <pasta> <video|stills> [fps] [passos]
// Precisa do build servido (npx astro preview) e do Playwright (npm i -D playwright).
import { chromium } from 'playwright';
import { mkdirSync, rmSync } from 'node:fs';

// CHROME_PATH opcional: usa um Chromium já instalado em vez do baixado pelo Playwright.
const exe = process.env.CHROME_PATH || undefined;
const base = process.env.SITE_URL || 'http://localhost:4321/';
const [w, h, dpr = 1] = process.argv[2].split('x').map(Number);
const out = process.argv[3];
const mode = process.argv[4] ?? 'video';
const fps = Number(process.argv[5] ?? 30);
const mobile = w < 700;
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const browser = await chromium.launch({ executablePath: exe });
const context = await browser.newContext({
  viewport: { width: w, height: h },
  deviceScaleFactor: dpr,
  isMobile: mobile,
  hasTouch: mobile,
  locale: 'pt-BR',
});
const page = await context.newPage();
const T0 = new Date('2026-12-13T09:00:00').getTime();
await page.clock.install({ time: T0 });
await page.clock.pauseAt(T0 + 50);
await page.goto(base, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);

const L = await page.evaluate(() => {
  const g = (id) => {
    const r = document.getElementById(id).getBoundingClientRect();
    return { top: r.top + scrollY, h: r.height };
  };
  return {
    vh: innerHeight,
    max: document.documentElement.scrollHeight - innerHeight,
    dia: g('dia'), avaliacoes: g('avaliacoes'), casa: g('casa'), tem: g('tem'),
    galeria: g('galeria'), chegar: g('chegar'),
  };
});

// Roteiro: [destino, segundos de viagem, segundos parado, nome do still]
const plan = [[0, 0, mode === 'stills' ? 4 : 2.2, 'hero']];
const panels = 6;
for (let i = 1; i < panels; i++) plan.push([L.dia.top + (i * L.dia.h) / panels, 1.1, 0.7, `dia-${i}`]);
plan.push([L.avaliacoes.top + L.vh * 0.15, 1.3, 1.2, 'avaliacoes']);
plan.push([L.casa.top, 1.1, 0.5, 'casa']);
plan.push([L.casa.top + L.casa.h - L.vh, 4.2, 0.6, 'casa-fim']);
plan.push([L.tem.top - (mobile ? 0 : 20), 1.3, 1.6, 'tem']);
plan.push([L.galeria.top, 1.8, 1.2, 'galeria']);
plan.push([L.chegar.top - (mobile ? 0 : L.vh * 0.05), 1.6, 1.0, 'chegar']);
plan.push([L.max, 1.6, 2.2, 'final']);
if (process.argv[6]) plan.length = Number(process.argv[6]);

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const frames = [];
let y = 0;
for (const [to, travel, hold, name] of plan) {
  const from = y;
  const nT = Math.round(travel * fps);
  for (let f = 1; f <= nT; f++) frames.push({ y: from + (to - from) * ease(f / nT) });
  const nH = Math.round(hold * fps);
  for (let f = 0; f < nH; f++) frames.push({ y: to, still: f === Math.floor(nH * 0.75) ? name : null });
  y = to;
}

const dt = 1000 / fps;
let i = 0;
for (const fr of frames) {
  await page.evaluate((y) => window.lenis?.scrollTo(y, { immediate: true, force: true }) ?? scrollTo(0, y), Math.round(fr.y));
  await page.clock.runFor(dt);
  if (mode === 'video') {
    await page.screenshot({ path: `${out}/f${String(i).padStart(5, '0')}.jpg`, quality: 92 });
  }
  if (fr.still && mode === 'stills') await page.screenshot({ path: `${out}/${fr.still}.png` });
  i++;
}
console.log(`${frames.length} quadros (${(frames.length / fps).toFixed(1)}s)`);
await browser.close();
