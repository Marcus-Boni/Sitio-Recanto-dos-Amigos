// Páginas de apoio: sobre, contato e privacidade. O mesmo conteúdo vira HTML ([pagina].astro)
// e Markdown para agentes ([pagina].md.ts). Só fatos de site.ts e do PRODUCT.md, nada inventado.
import { activities, amenities, houseFeatures, modalities, site, unpublished } from '@/data/site';

export type Item = string | { label?: string; text: string; href?: string };
export type Block = { h2: string } | { p: string } | { ul: Item[] };

export interface Page {
  slug: string;
  /** Tipo schema.org da página. */
  type: 'AboutPage' | 'ContactPage' | 'WebPage';
  /** Nome curto, para links e breadcrumb. */
  nav: string;
  title: string;
  description: string;
  heading: string;
  lede: string;
  body: Block[];
}

const whatsappItem: Item = { label: 'WhatsApp', text: site.phone, href: site.whatsapp };

export const pages: Page[] = [
  {
    slug: 'sobre',
    type: 'AboutPage',
    nav: 'Sobre',
    title: `Sobre o sítio | ${site.name}`,
    description:
      'O Sítio Recanto dos Amigos fica em Buenos Aires, interior de Guarapari (ES). Aluga para day use, pernoite, fim de semana e eventos.',
    heading: 'Sobre o Sítio Recanto dos Amigos',
    lede: 'Um sítio para alugar em Buenos Aires, no interior de Guarapari (ES), com a mata em volta e uma montanha de granito de pano de fundo.',
    body: [
      {
        p: 'O Sítio Recanto dos Amigos recebe famílias e grupos de amigos que querem passar um dia ou um fim de semana na natureza. O riacho corre no quintal, com um caminho de pedras iluminado até a água, e a piscina, o quiosque com churrasqueira e o gramado ficam todos no mesmo terreno.',
      },
      { h2: 'Como dá para alugar' },
      { ul: modalities.map((m) => ({ label: m.name, text: m.detail })) },
      { h2: 'A casa' },
      {
        p: 'Uma casa de dois andares, com duas suítes novas, sala de estar, cozinha equipada e varanda com vista para a mata.',
      },
      { ul: [...houseFeatures] },
      { h2: 'O que tem no sítio' },
      { ul: amenities.map((a) => ({ label: a.name, text: a.detail })) },
      { h2: 'Para quem quer mais que piscina' },
      { ul: activities.map((a) => ({ label: a.name, text: a.detail })) },
      { h2: 'Como reservar' },
      {
        p: `Não há reserva nem pagamento pelo site. Datas e valores são combinados pelo WhatsApp ${site.phone}. Ainda não estão publicados ${unpublished}: pergunte na conversa.`,
      },
      { ul: [whatsappItem, { label: 'Avaliações de hóspedes', text: 'Google', href: site.googleReviews }] },
    ],
  },
  {
    slug: 'contato',
    type: 'ContactPage',
    nav: 'Contato',
    title: `Contato e como chegar | ${site.name}`,
    description:
      'WhatsApp, telefone, Instagram e endereço do Sítio Recanto dos Amigos, em Buenos Aires, interior de Guarapari (ES).',
    heading: 'Contato e como chegar',
    lede: 'Todo o atendimento do sítio é feito pelo WhatsApp: datas, valores, localização e qualquer dúvida.',
    body: [
      { h2: 'WhatsApp e telefone' },
      {
        p: 'Para consultar datas, diga quando a turma quer vir, quantas pessoas vêm e se é para passar o dia, dormir na casa ou fazer um evento. A resposta vem pelo próprio WhatsApp.',
      },
      { ul: [whatsappItem, { label: 'Telefone', text: site.phone, href: site.phoneHref }] },
      { h2: 'Instagram' },
      { p: 'Fotos e novidades do sítio ficam no Instagram.' },
      { ul: [{ text: '@recan.todosamigos', href: site.instagram }] },
      { h2: 'Endereço' },
      {
        p: `${site.address.street}, ${site.address.reference.replace(/^P/, 'p')}. ${site.address.city}, ${site.address.state}, CEP ${site.address.postalCode}. O sítio fica no interior de Guarapari, com a mata em volta; para chegar sem erro, peça a localização exata pelo WhatsApp.`,
      },
      {
        ul: [
          { text: 'Abrir no Google Maps', href: site.mapsLink },
          { text: 'Pedir a localização pelo WhatsApp', href: site.whatsappLocation },
        ],
      },
      { h2: 'E-mail' },
      { p: 'O sítio não tem e-mail de atendimento. Use o WhatsApp ou o telefone.' },
    ],
  },
  {
    slug: 'privacidade',
    type: 'WebPage',
    nav: 'Privacidade',
    title: `Política de privacidade | ${site.name}`,
    description:
      'Como o site do Sítio Recanto dos Amigos trata dados: sem formulário, sem cadastro, sem cookies próprios e sem ferramentas de rastreamento.',
    heading: 'Política de privacidade',
    lede: 'Este site só apresenta o sítio. Ele não tem formulário, cadastro, login nem pagamento, e não usa cookies próprios, ferramentas de análise ou anúncios.',
    body: [
      { h2: 'O que a hospedagem registra' },
      {
        p: 'O site é hospedado na Netlify. Como todo servidor, ela registra dados técnicos de cada acesso, como endereço IP, navegador e página pedida, para entregar o site e protegê-lo contra abuso. Esses registros seguem a política de privacidade da Netlify.',
      },
      { h2: 'Serviços de terceiros' },
      {
        p: 'O mapa da seção "Como chegar" é do Google Maps e carrega dentro da página quando você chega perto dele; ao exibi-lo, o Google pode coletar dados conforme a política dele. Os botões de WhatsApp, Instagram e Google Maps só levam a esses serviços quando você clica, e cada um tem a sua própria política.',
      },
      {
        ul: [
          { text: 'Política de privacidade do Google', href: 'https://policies.google.com/privacy' },
          { text: 'Política de privacidade do WhatsApp', href: 'https://www.whatsapp.com/legal/privacy-policy' },
          { text: 'Política de privacidade do Instagram', href: 'https://privacycenter.instagram.com/policy' },
          { text: 'Política de privacidade da Netlify', href: 'https://www.netlify.com/privacy/' },
        ],
      },
      { h2: 'Conversas pelo WhatsApp' },
      {
        p: 'Quando você chama o sítio no WhatsApp, o seu nome, o seu número e as mensagens que você mandar são usados só para responder e combinar a sua visita.',
      },
      { h2: 'Seus direitos' },
      {
        p: `Pela Lei Geral de Proteção de Dados (Lei nº 13.709/2018), você pode perguntar quais dados seus o sítio tem e pedir que sejam corrigidos ou apagados. O pedido é feito pelo WhatsApp ${site.phone}.`,
      },
      { p: 'Última atualização: 8 de dezembro de 2026.' },
    ],
  },
];
