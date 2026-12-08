# Sítio Recanto dos Amigos

Site do Sítio Recanto dos Amigos, sítio para alugar em Buenos Aires, no interior de Guarapari (ES). É uma landing de página única que conta um dia no sítio, da manhã à noite, e leva o visitante a consultar datas e valores pelo WhatsApp.

## Stack

- [Astro](https://astro.build) com ilhas [React](https://react.dev) só onde há interação (menu, galeria, botão magnético, faixa de palavras)
- [Tailwind CSS](https://tailwindcss.com) v4 e componentes [shadcn/ui](https://ui.shadcn.com) (Radix)
- Movimento: [GSAP](https://gsap.com) (ScrollTrigger, SplitText), [Lenis](https://lenis.darkroom.engineering) e [Motion](https://motion.dev). Quem pede movimento reduzido recebe a página estática completa.
- Imagens otimizadas pelo `astro:assets` (AVIF/WebP responsivos)

## Rodando localmente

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

## Onde mexer

- **Textos, contatos e listas:** `src/data/site.ts` (WhatsApp, endereço, comodidades, depoimentos)
- **Páginas Sobre, Contato e Privacidade:** `src/data/pages.ts` (viram HTML em `src/pages/[pagina].astro` e Markdown em `src/pages/[pagina].md.ts`)
- **Seções da página:** `src/components/` (uma por seção, na ordem de `src/pages/index.astro`)
- **Fotos:** `src/assets/photos/`
- **Cores e tipografia:** `src/styles/global.css`
- **Contexto do produto:** `PRODUCT.md`

## Publicação

Hospedado na [Netlify](https://www.netlify.com). O `netlify.toml` define o build (`npm run build`, pasta `dist/`), a versão do Node, os cabeçalhos de segurança e o cache longo dos arquivos em `/_astro/`. Cada push no branch de produção publica o site.

Domínio: [sitiorecantodosamigos.com.br](https://sitiorecantodosamigos.com.br), registrado no registro.br, com DNS na Netlify. O `site` no `astro.config.mjs` usa esse endereço para gerar o canonical e a imagem de compartilhamento (prévia no WhatsApp); se o domínio mudar, troque lá.

## Buscadores e agentes de IA

O site é feito para ser lido tanto por gente quanto por buscadores e agentes de IA. Tudo sai dos mesmos dados (`site.ts` e `pages.ts`), então o HTML e as versões para agentes não divergem.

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
