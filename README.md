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
- **Seções da página:** `src/components/` (uma por seção, na ordem de `src/pages/index.astro`)
- **Fotos:** `src/assets/photos/`
- **Cores e tipografia:** `src/styles/global.css`
- **Contexto do produto:** `PRODUCT.md`

## Publicação

Hospedado na [Netlify](https://www.netlify.com). O `netlify.toml` define o build (`npm run build`, pasta `dist/`), a versão do Node, os cabeçalhos de segurança e o cache longo dos arquivos em `/_astro/`. Cada push no branch de produção publica o site.

Domínio: [sitiorecantodosamigos.com.br](https://sitiorecantodosamigos.com.br), registrado no registro.br, com DNS na Netlify. O `site` no `astro.config.mjs` usa esse endereço para gerar o canonical e a imagem de compartilhamento (prévia no WhatsApp); se o domínio mudar, troque lá.
