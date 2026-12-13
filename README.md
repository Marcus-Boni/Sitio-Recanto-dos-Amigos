<div align="center">

<a href="https://sitiorecantodosamigos.com.br">
  <img src="docs/readme/banner.jpg" alt="Sítio Recanto dos Amigos: o site no desktop e no celular" width="100%">
</a>

# Sítio Recanto dos Amigos

**A montanha de vista, o rio no quintal.**<br>
Uma landing que conta um dia inteiro no sítio, das 8h às 20h30, enquanto o visitante rola a página,<br>
e termina sempre no mesmo lugar: uma conversa no WhatsApp.

[![Site no ar](https://img.shields.io/badge/site-no_ar-1f3d2e?style=for-the-badge&logo=netlify&logoColor=white)](https://sitiorecantodosamigos.com.br)
[![Lighthouse desktop](https://img.shields.io/badge/lighthouse_desktop-100%20%C2%B7%20100%20%C2%B7%20100%20%C2%B7%20100-2e7d32?style=for-the-badge&logo=lighthouse&logoColor=white)](#-em-números)
[![WCAG 2.2 AA](https://img.shields.io/badge/WCAG_2.2-AA-e0683c?style=for-the-badge)](#acessível-de-verdade)

![Astro](https://img.shields.io/badge/Astro_7-BC52EE?logo=astro&logoColor=white)
![React](https://img.shields.io/badge/React_19-149ECA?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_v4-06B6D4?logo=tailwindcss&logoColor=white)
![GSAP](https://img.shields.io/badge/GSAP-0AE448?logo=greensock&logoColor=black)
![shadcn/ui](https://img.shields.io/badge/shadcn%2Fui-000000?logo=shadcnui&logoColor=white)
![Netlify](https://img.shields.io/badge/Netlify_Edge-00C7B7?logo=netlify&logoColor=white)
![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-lightgrey)

[**Ver o site**](https://sitiorecantodosamigos.com.br) ·
[**Vídeo do tour (MP4)**](docs/readme/tour-desktop.mp4) ·
[**Destaques técnicos**](#-o-que-tem-por-trás) ·
[**Rodar localmente**](#-rodando-localmente)

</div>

<br>

## ▶ O tour

<table>
  <tr>
    <td width="74%" valign="top">
      <a href="docs/readme/tour-desktop.mp4">
        <img src="docs/readme/tour-desktop.gif" alt="Rolagem pelo site no desktop: do hero das 8h aos painéis do dia até 20h30" width="100%">
      </a>
      <p align="center"><sub>Desktop · clique para o tour completo em MP4 (32 s, 1440×900, 30 fps)</sub></p>
    </td>
    <td width="26%" valign="top">
      <img src="docs/readme/tour-mobile.gif" alt="Rolagem pelo site no celular" width="100%">
      <p align="center"><sub>Celular</sub></p>
    </td>
  </tr>
</table>

> [!NOTE]
> Os vídeos não são gravação de tela. São quadro a quadro: o relógio do navegador é congelado (`page.clock` do Playwright controla `requestAnimationFrame`, `performance.now` e `Date`) e avançado 1/30 s por quadro, com a rolagem dirigida pelo Lenis numa curva própria. Sai liso mesmo numa máquina lenta, e sai igual toda vez. O roteiro está em [`docs/readme/capture.mjs`](docs/readme/capture.mjs).

<br>

## 🌅 Um dia no sítio

O hero e os cinco capítulos seguintes são painéis de tela cheia presos com GSAP ScrollTrigger. Cada horário segue a luz da foto, o "chão" da página muda de cor junto, e o relógio no header vai das 08:00 às 21h conforme a rolagem.

<img src="docs/readme/dia.jpg" alt="Os seis painéis do dia: 08:00, 10:30, 16:30, 17:45, 19:00 e 20:30" width="100%">

<img src="docs/readme/secoes.jpg" alt="Seções da casa, planta do sítio, depoimentos e galeria" width="100%">

<img src="docs/readme/mobile.jpg" alt="Cinco telas do site no celular" width="100%">

<br>

## 📊 Em números

| | Performance | Acessibilidade | Boas práticas | SEO | LCP | CLS |
| :-- | :-: | :-: | :-: | :-: | :-: | :-: |
| **Desktop** | **99–100** | **100** | **100** | **100** | 0,6 s | 0 |
| **Celular** (4G lento simulado, CPU 4×) | 84–88 | **100** | **100** | **100** | 1,1 s | 0,002 |

<sub>Lighthouse 13.8, duas rodadas de cada contra o build de produção (`astro preview`), em dez/2026. No ar, a CDN da Netlify e o cache imutável de <code>/_astro/</code> ajudam ainda mais. O que segura a nota de performance no celular é o tempo de bloqueio do JavaScript das animações (GSAP + hidratação das ilhas), o próximo ponto a atacar.</sub>

Além disso: **152 variantes de imagem** geradas no build (AVIF e WebP em vários tamanhos), **zero** dependência de terceiros em tempo de execução além do mapa, e uma **CSP** restritiva sem precisar de exceção para scripts externos.

<br>

## 🧠 O que tem por trás

### Movimento que não atrapalha

- **Uma instância só** de GSAP + Lenis para a página toda ([`src/scripts/motion.ts`](src/scripts/motion.ts)), registrada dentro de `gsap.matchMedia()`: tudo é montado e desmontado conforme a preferência do usuário.
- **`prefers-reduced-motion` recebe a página estática completa**, sem Lenis e sem painéis presos. Nada se perde, só a coreografia.
- Títulos entram linha a linha por trás de uma máscara (SplitText com `autoSplit`, que refaz o corte quando a fonte carrega ou a tela muda).
- Os textos aparecem animando `opacity` e não `autoAlpha`: com `visibility: hidden`, os links ainda não revelados seriam pulados por quem navega com Tab.
- Painéis medem `100svh` com uma sonda no DOM em vez de `innerHeight`, para não pular quando a barra de endereço do celular recolhe. Telas baixas (celular deitado) caem no layout corrido.
- Sheet e Dialog do Radix travam o body; um `MutationObserver` para o Lenis junto, para a página não rolar por trás do lightbox.

### Ilhas só onde há interação

Astro entrega HTML pronto. React hidrata **só** o que é interativo: menu mobile, lightbox da galeria, botão magnético, a faixa de palavras que acelera com a rolagem (com botão de pausa) e o mapa 3D da rota (MapLibre, carregado sob demanda só quando o visitante toca no botão). A grade da galeria, a planta do sítio e os painéis do dia são HTML estático animado por GSAP.

### Acessível de verdade

WCAG 2.2 AA é o piso, não a meta: foco visível em todo controle, conteúdo inteiro acessível por teclado e leitor de tela **antes** das animações rodarem, `alt` descritivo em cada foto, faixa animada com pausa, e a planta ilustrada vira uma lista numerada quando não há JavaScript. Lighthouse 100 nos dois perfis.

### Feito para buscadores e para agentes de IA

O mesmo conteúdo sai em formatos diferentes a partir dos mesmos dados, então nada diverge:

- JSON-LD com um grafo só (`WebSite`, `LodgingBusiness` com `contactPoint`, a página e o breadcrumb), canonical e Open Graph por página.
- `/llms.txt`, uma cópia em Markdown de cada página (`/index.md`, `/sobre.md`…) e **negociação de conteúdo** numa Edge Function: quem pede `Accept: text/markdown` recebe o Markdown, com `Vary: Accept`.
- `robots.txt` com `Content-Signal` explícito e `sitemap.xml` gerado no build.

### Segurança e entrega

Cabeçalhos definidos no [`netlify.toml`](netlify.toml): CSP fechada (`default-src 'self'`, `frame-src 'none'`, `worker-src 'self'`, liberando apenas `tiles.openfreemap.org` e `tiles.mapterhorn.com` para o mapa 3D sob demanda), HSTS, `X-Frame-Options: DENY` e `Permissions-Policy` desligando câmera, microfone, pagamento e USB (com `geolocation=(self)` pedida só no clique do botão de rota). A chave da Geoapify fica apenas na Function `/api/rota` — nunca vai para o navegador. Arquivos com hash em `/_astro/` vão com `Cache-Control: immutable` por um ano.

### Verdade como regra de produto

Nada de preço, capacidade, nota média ou "o melhor da região" inventado: o site diz só o que é verdade hoje, com fotos reais e depoimentos reais do Google. As regras estão em [`PRODUCT.md`](PRODUCT.md) e valem para gente e para IA que mexer no código.

<br>

## 🏗️ Arquitetura

```mermaid
flowchart LR
  subgraph Fonte["Uma fonte de verdade"]
    A["src/data/site.ts"]
    B["src/data/pages.ts"]
    C["src/assets/photos"]
  end
  subgraph Build["astro build"]
    D["HTML estático + ilhas React"]
    E["Cópias .md + llms.txt"]
    F["sitemap.xml + JSON-LD"]
    G["AVIF / WebP responsivos"]
  end
  subgraph Netlify["Netlify"]
    H["CDN + cabeçalhos de segurança"]
    I["Edge Function: Accept text/markdown"]
  end
  A --> D
  A --> E
  B --> D
  B --> E
  A --> F
  C --> G
  D --> H
  F --> H
  G --> H
  E --> I
  H --> P["Pessoas"]
  H --> S["Buscadores"]
  I --> R["Agentes de IA"]
```

<br>

## 🧰 Stack

| Camada | Escolha | Por quê |
| :-- | :-- | :-- |
| Framework | [Astro 7](https://astro.build) | HTML estático por padrão, JavaScript só nas ilhas |
| Interação | [React 19](https://react.dev) | Menu, lightbox, botão magnético, faixa de palavras |
| Estilo | [Tailwind CSS v4](https://tailwindcss.com) + [shadcn/ui](https://ui.shadcn.com) (Radix) | Tokens de cor por seção (`data-ground`) e componentes acessíveis |
| Movimento | [GSAP](https://gsap.com) (ScrollTrigger, SplitText, DrawSVG), [Lenis](https://lenis.darkroom.engineering), [Motion](https://motion.dev) | Rolagem suave e coreografia presa à rolagem |
| Mapa 3D | [MapLibre GL](https://maplibre.org) + [OpenFreeMap](https://openfreemap.org) + [Mapterhorn](https://mapterhorn.com) + [Geoapify](https://www.geoapify.com) | Voo 3D pela rota até o sítio, baixado só sob demanda, com proxy na Netlify Function |
| Tipografia | Young Serif + Figtree (auto-hospedadas) | Sem requisição a terceiros, compatível com a CSP |
| Imagens | `astro:assets` | AVIF/WebP responsivos gerados no build |
| Hospedagem | [Netlify](https://www.netlify.com) + Functions & Edge | Deploy por push, proxy de rota e negociação de conteúdo na borda |

<br>

## 🚀 Rodando localmente

Requer Node.js 22 ou mais novo.

```sh
npm install
npm run dev      # http://localhost:4321
```

| Comando | O que faz |
| :-- | :-- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run check` | Checagem de tipos do Astro |
| `npm run build` | Gera o site estático em `dist/` |
| `npm run preview` | Serve o build localmente |
| `npm test` | Testes da rota, do analytics cookieless e das funções (sem rede) |
| `npm run routes` | Regera as rotas dos pontos de partida prontos (pede `GEOAPIFY_API_KEY`) |

<details>
<summary><b>Estrutura do projeto</b></summary>

```text
src/
├── assets/photos/      fotos reais do sítio (viram AVIF/WebP no build)
├── components/         uma seção por arquivo, na ordem de pages/index.astro
│   ├── Day.astro       hero + os cinco painéis do dia
│   ├── House.astro     a casa, com passeio horizontal
│   ├── Amenities.astro planta ilustrada e lugares com foto
│   ├── Gallery.astro   grade + Lightbox.tsx
│   ├── Route*.tsx      painel e voo 3D pela rota (MapLibre sob demanda)
│   └── ui/             componentes shadcn/ui
├── data/               site.ts, pages.ts e routes.json: todo o conteúdo
├── layouts/Base.astro  metadados, Open Graph e JSON-LD
├── pages/              HTML, cópias .md, llms.txt e sitemap
├── scripts/motion.ts   GSAP + Lenis, uma instância para a página
└── styles/global.css   paleta, tipografia e tokens
netlify/
├── edge-functions/     negociação Accept: text/markdown
└── functions/          POST /api/rota, POST /api/analytics e /api/admin/*
scripts/routes.mjs      gera rotas dos pontos de partida prontos
tests/                  testes de rota, analytics e funções (sem rede)
docs/                   guias e as mídias deste README
```

</details>

<br>

## ✏️ Onde mexer

- **Textos, contatos e listas:** `src/data/site.ts` (WhatsApp, endereço, comodidades, depoimentos)
- **Páginas Sobre, Contato e Privacidade:** `src/data/pages.ts` (viram HTML em `src/pages/[pagina].astro` e Markdown em `src/pages/[pagina].md.ts`)
- **Seções da página:** `src/components/` (uma por seção, na ordem de `src/pages/index.astro`)
- **Fotos:** `src/assets/photos/`
- **Cores e tipografia:** `src/styles/global.css`
- **Contexto do produto:** `PRODUCT.md`

## 🌐 Publicação

Hospedado na [Netlify](https://www.netlify.com). O `netlify.toml` define o build (`npm run build`, pasta `dist/`), a versão do Node, os cabeçalhos de segurança e o cache longo dos arquivos em `/_astro/`. Cada push no branch de produção publica o site.

Domínio: [sitiorecantodosamigos.com.br](https://sitiorecantodosamigos.com.br), registrado no registro.br, com DNS na Netlify. O `site` no `astro.config.mjs` usa esse endereço para gerar o canonical e a imagem de compartilhamento (prévia no WhatsApp); se o domínio mudar, troque lá. O passo a passo para cadastrar o site no Google e no Bing está em [`docs/PASSO-A-PASSO-SEO.md`](docs/PASSO-A-PASSO-SEO.md).

## 🗺️ O caminho até o sítio (mapa 3D)

A seção "Como chegar" mostra o caminho de carro até o sítio num mapa em 3D, com distância e tempo. O mapa (MapLibre) só é baixado quando a pessoa toca num botão.

| Peça | Onde | O que faz |
| :-- | :-- | :-- |
| Painel e mapa | `src/components/RoutePreview.tsx`, `RouteFlight.tsx` | O painel em texto funciona sem o mapa; o mapa faz o voo pela rota. |
| Função | `netlify/functions/rota.ts` | `POST /api/rota`: recebe a posição já arredondada (cerca de 100 m) e pede a rota à Geoapify. Não guarda nem registra nada. |
| Pontos de partida prontos | `departures` em `src/data/site.ts`, rotas em `src/data/routes.json` | Para quem não informa a localização. |
| Destino | `site.geo` em `src/data/site.ts` | Fonte única: links, JSON-LD e rota saem daqui. |

Serviços: rota da [Geoapify](https://www.geoapify.com/), mapa da [OpenFreeMap](https://openfreemap.org) e relevo da [Mapterhorn](https://mapterhorn.com). Só a Geoapify pede chave. Ela fica na variável `GEOAPIFY_API_KEY` da Netlify (escopo Functions) e nunca entra no repositório nem no navegador.

Se mudar um ponto de partida ou o ponto do sítio, regere as rotas prontas e faça o commit do `routes.json`:

```powershell
$env:GEOAPIFY_API_KEY = 'sua-chave'; npm run routes
```

O `astro dev` não aplica os cabeçalhos do `netlify.toml` nem roda a função: o CSP e a rota a partir da localização só se testam numa prévia de deploy da Netlify. Trocar de serviço de mapa exige liberar o host novo no CSP do `netlify.toml` e atualizar a página de Privacidade.

## 📈 Analytics próprio sem cookies e painel `/admin`

O site mede tráfego e conversões diretamente na própria Netlify, sem serviços externos, sem relaxar a CSP e sem precisar de banner de cookies:

| Peça | Onde | O que faz |
| :-- | :-- | :-- |
| Coletor leve | `src/scripts/analytics.ts` | Envia pageviews, cliques em botões (WhatsApp por ponto/modalidade, galeria, mapa 3D, Maps, Waze, Instagram) e profundidade de leitura para `/api/analytics` via `sendBeacon`. Zero cookies, zero `localStorage`, zero fingerprinting. |
| Coleta e privacidade | `netlify/functions/analytics.ts` | Filtra bots e acessos do próprio dono logado, lê cidade/estado de `context.geo` e conta visitantes únicos do dia via HMAC-SHA256 com sal aleatório que muda e é apagado todo dia (IP nunca é gravado). |
| Armazenamento | `src/lib/analytics/store.ts` | Grava eventos imutáveis em **Netlify Blobs** (`sitio-analytics`) e compacta automaticamente dias fechados em `daily/YYYY-MM-DD.json`, removendo os eventos brutos e os sais antigos. |
| Painel privado | `src/pages/admin.astro`, `netlify/functions/admin-*.ts` | Painel em `/admin/` (`noindex`, fora do `sitemap.xml` e `robots.txt`) protegido por cookie `HttpOnly; SameSite=Strict; Path=/api`, com gráficos, funil até o WhatsApp, origens/UTMs, gerador de links curtos e exportação CSV/JSON. |
| Links curtos próprios | `netlify/functions/shortlink.ts`, `src/lib/analytics/links.ts` | Redireciona `/r/<apelido>` (ex.: `/r/bio`, `/r/wpp`) para a página interna com os parâmetros UTM, e o coletor limpa os `utm_*` da barra de endereço logo após a leitura. |

Para ativar o painel na Netlify, crie na aba **Project configuration → Environment variables** (escopo Functions):

- `ANALYTICS_ADMIN_PASSWORD` *(obrigatória)* — senha forte para entrar em `/admin/`.
- `ANALYTICS_SECRET` *(opcional)* — segredo aleatório (≥ 16 caracteres) usado para assinar os cookies de sessão; se omitida, uma chave dedicada é derivada de `ANALYTICS_ADMIN_PASSWORD`.

Localmente, `npm run dev` oferece uma prévia com dados de exemplo em `http://localhost:4321/admin/`; para rodar as funções reais e os Blobs localmente, use `npx netlify dev`.

## 🤖 Buscadores e agentes de IA

| Arquivo | Para quê |
| :-- | :-- |
| `public/robots.txt` | Libera todos os robôs, inclusive os de IA, com `Content-Signal: search=yes, ai-input=yes, ai-train=yes`. Para não deixar treinar modelos, troque `ai-train` para `no`. |
| `src/pages/sitemap.xml.ts` | `/sitemap.xml` com todas as páginas indexáveis. |
| `src/layouts/Base.astro` | Título, descrição, canonical e Open Graph por página, e o JSON-LD (`WebSite`, `LodgingBusiness` com `contactPoint`, a página e o breadcrumb). |
| `src/pages/llms.txt.ts` | `/llms.txt`: resumo do sítio, quando indicá-lo e como agir. |
| `src/pages/*.md.ts` | Cópia em Markdown de cada página (`/index.md`, `/sobre.md`…) e o `/404.md`. |
| `netlify/edge-functions/` | Quem pede `Accept: text/markdown` recebe a cópia .md da página (com `Vary: Accept`) e, num endereço inexistente, um 404 em Markdown. As cópias .md apontam a página HTML como canônica. |

Para conferir depois de publicar:

```sh
curl -i -H "Accept: text/markdown" https://sitiorecantodosamigos.com.br/
curl -i -H "Accept: text/markdown" https://sitiorecantodosamigos.com.br/nao-existe
```

A nota de prontidão para agentes fica em [is-agentic.com](https://is-agentic.com/scan/sitiorecantodosamigos.com.br). Preço, capacidade e regras não aparecem em lugar nenhum de propósito: são decisões do dono ainda em aberto (veja `PRODUCT.md`).

## 🎬 Mídias deste README

Tudo em `docs/readme/` sai de dois scripts, rodando contra o build local:

```sh
npm run build && npx astro preview          # em um terminal
npm i -D playwright && npx playwright install chromium
node docs/readme/capture.mjs 1440x900x2 .readme/stills-desktop stills
node docs/readme/capture.mjs 390x844x3  .readme/stills-mobile  stills
node docs/readme/capture.mjs 1440x900x1.3334 .readme/frames-desktop video
node docs/readme/compose.mjs                # monta banner.jpg, dia.jpg, secoes.jpg e mobile.jpg
```

Os quadros viram MP4 e GIF com `ffmpeg` (os comandos estão no começo do `compose.mjs`).

## 📄 Licença

[MIT](LICENSE) © Marcus Boni
