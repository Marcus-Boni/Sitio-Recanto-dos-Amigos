// Monta as imagens de vitrine do README a partir dos stills de capture.mjs (em .readme/).
// Rode da raiz do projeto: node docs/readme/compose.mjs
//
// Vídeos, a partir dos quadros (ffmpeg):
//   ffmpeg -framerate 30 -i .readme/frames-desktop/f%05d.jpg -vf scale=1440:-2:flags=lanczos -c:v libx264 -preset slow -crf 27 -pix_fmt yuv420p -movflags +faststart docs/readme/tour-desktop.mp4
//   ffmpeg -framerate 30 -t 12.4 -i .readme/frames-desktop/f%05d.jpg -vf "fps=12,scale=760:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle" docs/readme/tour-desktop.gif
//   (celular: node docs/readme/capture.mjs 390x844x2 .readme/frames-mobile video 30 7, e o mesmo GIF com scale=270)
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const exe = process.env.CHROME_PATH || undefined;
const root = path.resolve('.');
const here = path.resolve('.readme');
const outDir = path.resolve('docs/readme');
mkdirSync(outDir, { recursive: true });
mkdirSync(here, { recursive: true });
const u = (p) => pathToFileURL(path.resolve(p)).href;
const D = (n) => u(`.readme/stills-desktop/${n}.png`);
const M = (n) => u(`.readme/stills-mobile/${n}.png`);
const fonts = `
@font-face{font-family:'Young Serif';src:url('${u(root + '/node_modules/@fontsource/young-serif/files/young-serif-latin-400-normal.woff2')}') format('woff2');}
@font-face{font-family:'Figtree';font-weight:300 900;src:url('${u(root + '/node_modules/@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2')}') format('woff2');}
:root{--cream:oklch(0.965 0.022 85);--sand:oklch(0.905 0.055 68);--ink:oklch(0.24 0.04 160);--coral:oklch(0.68 0.165 38);
--ember:oklch(0.33 0.075 40);--night:oklch(0.19 0.035 165);--night-2:oklch(0.26 0.04 165);--amber:oklch(0.86 0.13 82);}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:'Figtree',sans-serif;-webkit-font-smoothing:antialiased}
.serif{font-family:'Young Serif',serif;font-weight:400}
.browser{border-radius:14px;overflow:hidden;background:#fff;box-shadow:0 40px 80px -20px rgba(0,0,0,.55),0 0 0 1px rgba(255,255,255,.08)}
.bar{height:34px;background:#ece9e1;display:flex;align-items:center;gap:7px;padding:0 14px}
.bar i{width:11px;height:11px;border-radius:50%;background:#d9d4c7;display:block}
.bar i:nth-child(1){background:#ff5f57}.bar i:nth-child(2){background:#febc2e}.bar i:nth-child(3){background:#28c840}
.url{margin-left:18px;flex:1;height:22px;border-radius:6px;background:#fff;font-size:12px;color:#6b6b6b;display:flex;align-items:center;justify-content:center;letter-spacing:.01em}
.browser img{display:block;width:100%}
.phone{border-radius:44px;padding:10px;background:#0b0f0d;box-shadow:0 40px 80px -20px rgba(0,0,0,.6),inset 0 0 0 2px #2a302d}
.phone img{display:block;width:100%;border-radius:34px}
.grain{position:absolute;inset:0;pointer-events:none;opacity:.07;background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")}
`;

const pages = {
  // Capa do README
  banner: {
    w: 1280, h: 720, html: `
<div style="position:relative;width:1280px;height:720px;overflow:hidden;background:radial-gradient(120% 90% at 85% 10%, var(--night-2), var(--night) 60%);color:var(--cream)">
  <div class="grain"></div>
  <div style="position:absolute;left:64px;top:70px;width:470px">
    <div style="display:inline-flex;gap:10px;align-items:center;font-size:13px;letter-spacing:.14em;text-transform:uppercase;color:var(--amber)">
      <span style="width:8px;height:8px;border-radius:50%;background:var(--coral);box-shadow:0 0 0 4px color-mix(in oklch,var(--coral) 30%,transparent)"></span>Guarapari · Espírito Santo
    </div>
    <h1 class="serif" style="font-size:64px;line-height:1.02;margin-top:22px;letter-spacing:-.01em">Sítio Recanto<br>dos Amigos</h1>
    <p style="margin-top:22px;font-size:19px;line-height:1.5;color:color-mix(in oklch,var(--cream) 78%,transparent);max-width:420px">
      A montanha de vista, o rio no quintal. Uma landing que conta um dia inteiro no sítio, das 8h às 20h30, enquanto você rola.
    </p>
    <div style="margin-top:34px;display:flex;flex-wrap:wrap;gap:8px;max-width:440px">
      ${['Astro 7', 'React 19', 'Tailwind v4', 'GSAP', 'Lenis', 'Motion', 'shadcn/ui', 'Netlify Edge'].map((t) => `<span style="font-size:13px;font-weight:600;padding:7px 12px;border-radius:999px;border:1px solid color-mix(in oklch,var(--cream) 22%,transparent);color:var(--cream)">${t}</span>`).join('')}
    </div>
    <div style="position:absolute;top:560px;font-size:14px;color:color-mix(in oklch,var(--cream) 60%,transparent);letter-spacing:.02em">sitiorecantodosamigos.com.br</div>
  </div>
  <div class="browser" style="position:absolute;left:575px;top:92px;width:760px;transform:rotate(-1.5deg)">
    <div class="bar"><i></i><i></i><i></i><div class="url">sitiorecantodosamigos.com.br</div></div>
    <img src="${D('hero')}">
  </div>
  <div class="phone" style="position:absolute;left:1000px;top:300px;width:220px;transform:rotate(4deg)">
    <img src="${M('dia-5')}">
  </div>
</div>`,
  },
  // As seis telas do dia
  dia: {
    w: 1280, h: 640, html: `
<div style="position:relative;width:1280px;height:640px;background:var(--cream);color:var(--ink);padding:40px 48px">
  <div style="display:flex;justify-content:space-between;align-items:end">
    <h2 class="serif" style="font-size:34px">Um dia no sítio, em seis telas</h2>
    <p style="font-size:15px;color:oklch(0.42 0.035 160)">Painéis presos com GSAP ScrollTrigger · o relógio do header acompanha a rolagem</p>
  </div>
  <div style="margin-top:26px;display:grid;grid-template-columns:repeat(3,1fr);gap:18px">
    ${['hero', 'dia-1', 'dia-2', 'dia-3', 'dia-4', 'dia-5'].map((n) => `
      <figure style="position:relative;border-radius:12px;overflow:hidden;box-shadow:0 18px 40px -18px rgba(20,40,30,.45),0 0 0 1px rgba(20,40,30,.08)">
        <img src="${D(n)}" style="display:block;width:100%">
      </figure>`).join('')}
  </div>
</div>`,
  },
  // Celular
  mobile: {
    w: 1280, h: 760, html: `
<div style="position:relative;width:1280px;height:760px;overflow:hidden;background:linear-gradient(160deg,var(--coral),oklch(0.53 0.16 35));color:var(--cream)">
  <div class="grain"></div>
  <div style="position:absolute;left:56px;top:48px">
    <h2 class="serif" style="font-size:34px">Feito para o celular</h2>
    <p style="margin-top:8px;font-size:16px;opacity:.85">É pelo celular, num link do WhatsApp, que o grupo decide.</p>
  </div>
  <div style="position:absolute;left:0;right:0;top:150px;display:flex;justify-content:center;gap:28px">
    ${['hero', 'dia-4', 'tem', 'galeria', 'avaliacoes'].map((n, i) => `<div class="phone" style="width:220px;transform:translateY(${[30, 0, 50, 10, 40][i]}px)"><img src="${M(n)}"></div>`).join('')}
  </div>
</div>`,
  },
  // Casa / planta / galeria / reviews (desktop)
  secoes: {
    w: 1280, h: 930, html: `
<div style="position:relative;width:1280px;height:930px;background:var(--night);color:var(--cream);padding:40px 48px">
  <div class="grain"></div>
  <div style="display:flex;justify-content:space-between;align-items:end;gap:24px">
    <h2 class="serif" style="font-size:34px;white-space:nowrap">Cada seção com o próprio movimento</h2>
    <p style="font-size:15px;opacity:.7;white-space:nowrap">Passeio horizontal · planta interativa · lightbox · varal de lâmpadas em SVG</p>
  </div>
  <div style="margin-top:26px;display:grid;grid-template-columns:1fr 1fr;gap:20px">
    ${[['casa-fim', 'A casa — rolagem vertical vira passeio horizontal'], ['tem', 'O que tem — planta do sítio em SVG, com abas'], ['avaliacoes', 'Quem veio, conta — depoimentos reais do Google'], ['galeria', 'Galeria — grade animada + lightbox em React']].map(([n, c]) => `
      <figure>
        <div style="border-radius:12px;overflow:hidden;box-shadow:0 0 0 1px rgba(255,255,255,.1)"><img src="${D(n)}" style="display:block;width:100%"></div>
        <figcaption style="margin-top:10px;font-size:14px;opacity:.8">${c}</figcaption>
      </figure>`).join('')}
  </div>
</div>`,
  },
};

const browser = await chromium.launch({ executablePath: exe, args: ['--allow-file-access-from-files'] });
for (const [name, { w, h, html }] of Object.entries(pages)) {
  const file = path.join(here, `compose-${name}.html`);
  writeFileSync(file, `<!doctype html><meta charset="utf-8"><style>${fonts}</style><body style="width:${w}px;height:${h}px">${html}</body>`);
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  await page.goto(pathToFileURL(file).href, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(outDir, `${name}.jpg`), type: 'jpeg', quality: 85 });
  await page.close();
  console.log('ok', name);
}
await browser.close();
