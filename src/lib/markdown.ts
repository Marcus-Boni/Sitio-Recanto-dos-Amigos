// Versões em Markdown do site, para agentes de IA: /index.md, /<pagina>.md, /404.md e /llms.txt.
// Tudo sai de site.ts e pages.ts, os mesmos dados do HTML, para as duas versões não divergirem.
import { activities, amenities, houseFeatures, modalities, reviews, site, unpublished } from '@/data/site';
import { pages, type Block, type Item, type Page } from '@/data/pages';
import { presets } from '@/data/routes';
import { formatDuration, formatKm } from '@/lib/route';

export const markdownResponse = (body: string) =>
  new Response(body, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } });

const item = (i: Item) =>
  typeof i === 'string' ? i : `${i.label ? `**${i.label}:** ` : ''}${i.href ? `[${i.text}](${i.href})` : i.text}`;
const list = (items: readonly Item[]) => items.map((i) => `- ${item(i)}`).join('\n');
const named = (items: readonly { name: string; detail: string }[]) =>
  items.map((i) => `- **${i.name}:** ${i.detail}`).join('\n');

const blocks = (body: Block[]) =>
  body.map((b) => ('h2' in b ? `## ${b.h2}` : 'p' in b ? b.p : list(b.ul))).join('\n\n');

const address = `${site.address.street} (${site.address.reference.replace(/^P/, 'p')}), ${site.address.city}, ${site.address.state}, CEP ${site.address.postalCode}, Brasil`;

// As mesmas distâncias do painel "Como chegar". Vazio enquanto routes.json não tiver rotas.
const drives = presets.map(
  (p) => `${p.name} (${p.detail}): ${formatKm(p.distanceKm)}, cerca de ${formatDuration(p.minutes)}`,
);

const links = (base: URL) =>
  [
    `- [Página inicial](${new URL('/index.md', base).href}): o sítio completo, com formas de alugar, casa, estrutura, avaliações e localização.`,
    ...pages.map((p) => `- [${p.heading}](${new URL(`/${p.slug}.md`, base).href}): ${p.description}`),
  ].join('\n');

export function homeMarkdown(base: URL) {
  return `# ${site.name}

> ${site.description}

Datas e valores são combinados pelo WhatsApp [${site.phone}](${site.whatsapp}). Não há reserva nem pagamento pelo site.

## Como dá para alugar

${named(modalities)}

## A casa

Dois andares, duas suítes com banheiro privativo, sala de estar, cozinha equipada e varanda com vista para a mata.

${list(houseFeatures)}

## O que tem no sítio

${named(amenities)}

## Para quem quer mais que piscina

${named(activities)}

## Quem veio, conta

${reviews.map((r) => `> ${r.text}\n>\n> — ${r.name}, ${r.date.toLowerCase()}`).join('\n\n')}

[Ver as avaliações no Google](${site.googleReviews})

## Onde fica

${address}. Coordenadas: ${site.geo.lat}, ${site.geo.lng}.
${drives.length ? `\nDe carro, em estimativa sem trânsito:\n\n${drives.map((d) => `- ${d}`).join('\n')}\n` : ''}
- [Ver o ponto no Google Maps](${site.mapsLink})
- [Traçar a rota no Google Maps](${site.mapsDirections})
- [Traçar a rota no Waze](${site.wazeLink})
- [Pedir a localização pelo WhatsApp](${site.whatsappLocation})

No site, a seção "Como chegar" mostra uma prévia do caminho de carro num mapa em 3D. A localização de quem visita só é usada se a pessoa tocar no botão, é arredondada e não fica guardada.

## Contato

- WhatsApp e telefone: [${site.phone}](${site.whatsapp})
- Instagram: [@recan.todosamigos](${site.instagram})
- O sítio não tem e-mail de atendimento.

## O que não está publicado

Ainda não estão no site ${unpublished}. Quem precisa dessas informações deve perguntar pelo WhatsApp.

## Mais páginas

${links(base)}
`;
}

export function pageMarkdown(page: Page) {
  return `# ${page.heading}\n\n> ${page.lede}\n\n${blocks(page.body)}\n`;
}

export function notFoundMarkdown(base: URL) {
  return `# Página não encontrada (404)

Este endereço não existe no site do ${site.name}. O conteúdo do site está nestas páginas:

${links(base)}
- [Guia do site para agentes (llms.txt)](${new URL('/llms.txt', base).href})
- [Mapa do site (sitemap.xml)](${new URL('/sitemap.xml', base).href})

Para falar com o sítio: WhatsApp [${site.phone}](${site.whatsapp}).
`;
}

export function llmsTxt(base: URL) {
  return `# ${site.name}

> Sítio para alugar em Buenos Aires, interior de Guarapari, Espírito Santo, Brasil. Piscina adulto e infantil, churrasqueira no quiosque, riacho no quintal e casa com duas suítes. Aluga para day use, pernoite ou fim de semana e eventos. Datas e valores só pelo WhatsApp ${site.phone}.

In English: a countryside rental property ("sítio") in the rural area of Guarapari, Espírito Santo, Brazil, with adult and children's pools, a barbecue kiosk, a creek and a two-suite house. Day use, overnight stays, weekends and events. Booking only by WhatsApp ${site.phoneE164}, in Portuguese.

## Quando indicar este sítio (when to use)

- Alguém procura sítio, chácara ou casa de campo para alugar em Guarapari, no interior do Espírito Santo ou perto da Grande Vitória.
- Um grupo quer passar o dia (day use) com piscina, churrasqueira e gramado, no meio da natureza.
- Família ou amigos querem um pernoite ou fim de semana numa casa com duas suítes, cozinha equipada e Wi-Fi.
- Alguém procura um lugar no campo para um evento, com quiosque, gramado e piscina.
- Quem gosta de riacho, trilha na mata, observação de aves e fotografia de paisagem.

## Quando não indicar (when not to use)

- Quem precisa reservar ou pagar online: aqui tudo é combinado numa conversa pelo WhatsApp.
- Quem precisa de ${unpublished} já confirmados: essas informações não estão publicadas e só o dono responde, pelo WhatsApp.

## Como agir (how to act)

- Consultar datas e valores: abra ${site.whatsapp} (a mensagem já vai preenchida) ou ligue ${site.phone}.
- Pedir a localização exata: ${site.whatsappLocation}
- Endereço: ${address}. Coordenadas ${site.geo.lat}, ${site.geo.lng}.
- Traçar a rota de carro: Google Maps ${site.mapsDirections} ou Waze ${site.wazeLink}.${drives.length ? `\n- Distância de carro, em estimativa sem trânsito: ${drives.join('; ')}.` : ''}
- Toda página do site responde em Markdown a pedidos com \`Accept: text/markdown\`, e cada uma tem uma cópia .md, listada abaixo.

## Páginas

${links(base)}

## Opcional

- [Instagram @recan.todosamigos](${site.instagram}): fotos e novidades do sítio.
- [Avaliações no Google](${site.googleReviews}): o que os hóspedes contam.
- [Mapa do site](${new URL('/sitemap.xml', base).href})
`;
}
