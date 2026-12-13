// Páginas de apoio: sobre, contato e privacidade. O mesmo conteúdo vira HTML ([pagina].astro)
// e Markdown para agentes ([pagina].md.ts). Só fatos de site.ts e do PRODUCT.md, nada inventado.
import { presets } from '@/data/routes';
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
          { text: 'Traçar a rota no Google Maps', href: site.mapsDirections },
          { text: 'Traçar a rota no Waze', href: site.wazeLink },
          { text: 'Pedir a localização pelo WhatsApp', href: site.whatsappLocation },
        ],
      },
      {
        p: 'Na página inicial, a seção "Como chegar" mostra uma prévia do caminho de carro num mapa em 3D, com a distância e o tempo estimado, sem trânsito. Para dirigir, use o Google Maps ou o Waze.',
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
      'Como o site do Sítio Recanto dos Amigos trata dados: sem formulário, sem cadastro, sem cookies para visitantes e sem rastreadores de terceiros. Estatísticas anônimas e agregadas rodam no próprio site.',
    heading: 'Política de privacidade',
    lede: 'Este site só apresenta o sítio. Ele não tem formulário, cadastro nem pagamento, não coloca cookies nem grava nada no navegador de quem visita, não exibe anúncios e não envia dados para ferramentas de rastreamento de terceiros. Medimos apenas estatísticas anônimas e agregadas de acesso no próprio site, e a sua localização exata só é pedida se você tocar no botão que mostra o caminho até o sítio.',
    body: [
      { h2: 'Estatísticas anônimas de acesso' },
      {
        p: 'Para saber quantas pessoas visitam o site, de onde chegam e quais botões levam à conversa no WhatsApp, o site registra estatísticas agregadas diretamente na própria hospedagem (Netlify), sem enviar nada para Google, Meta ou empresas de publicidade.',
      },
      {
        p: 'O que é contado: a página acessada, o site ou campanha que trouxe você até aqui, o tipo de aparelho, navegador e sistema, a cidade, o estado e o país aproximados (informados pela própria rede da Netlify), o tempo ativo na página, até que seção houve leitura e cliques em botões como WhatsApp, galeria de fotos e prévia de rota.',
      },
      {
        p: 'O que não é usado nem guardado: nenhum cookie, nenhum armazenamento do navegador (como localStorage), nenhuma impressão digital persistente do aparelho (fingerprinting) e nenhum endereço IP armazenado. Para contar visitantes únicos por dia sem cookies, o servidor gera um código criptográfico irreversível em memória com uma chave aleatória que muda e é apagada todo dia. Depois que o dia fecha, ficam apenas os totais somados — não é possível identificar uma pessoa nem reconhecê-la em outro dia.',
      },
      {
        p: 'A área restrita de administração (/admin), usada apenas pelo responsável pelo sítio para consultar esses totais, utiliza um único cookie técnico de autenticação, nunca emitido para quem visita o site.',
      },
      { h2: 'O que a hospedagem registra' },
      {
        p: 'O site é hospedado na Netlify. Como todo servidor, ela registra dados técnicos de cada acesso, como endereço IP, navegador e página pedida, para entregar o site e protegê-lo contra abuso. Esses registros seguem a política de privacidade da Netlify.',
      },
      { h2: 'O caminho até o sítio e a sua localização' },
      {
        p: `Na seção "Como chegar", o botão "Ver o caminho da minha casa" pede a localização do seu aparelho. O pedido só acontece quando você toca no botão, nunca ao abrir a página, e o site não pede de novo se você negar. Sem a localização, dá para ${presets.length ? `escolher um ponto de partida pronto, como ${presets[0]!.name}, ou ` : ''}abrir o caminho no Google Maps ou no Waze.`,
      },
      {
        p: 'O que é coletado: a latitude e a longitude do aparelho, arredondadas para cerca de 100 metros antes de saírem dele. Para quê: só para calcular o caminho de carro, a distância e o tempo até o sítio. Quem recebe: uma função do próprio site, hospedada na Netlify, repassa esse ponto arredondado e o ponto do sítio à Geoapify, o serviço que calcula a rota. A Geoapify não recebe o seu endereço IP nem nada que diga quem você é e, segundo a política dela, guarda os dados de cada pedido, em geral, por até 24 horas.',
      },
      {
        p: 'O site não guarda a sua localização: ela não vai para cookies nem para o armazenamento do navegador, não é gravada em registros e não é enviada a ferramentas de análise. Ela fica só na memória da página e some quando você fecha ou recarrega.',
      },
      { h2: 'O mapa em 3D' },
      {
        p: 'O mapa só é carregado quando você pede um caminho. Nesse momento o seu navegador busca os pedaços do mapa na OpenFreeMap e os do relevo na Mapterhorn. Como em qualquer acesso na internet, esses dois serviços veem o seu endereço IP e quais pedaços foram pedidos, o que indica a região que aparece na sua tela. A OpenFreeMap informa que não guarda endereços IP nos registros de acesso; a Mapterhorn informa que guarda IP, navegador e endereço pedido por até 30 dias. Os dados do mapa são do OpenStreetMap.',
      },
      { h2: 'Serviços de terceiros' },
      {
        p: 'O site não incorpora mapa nem conteúdo do Google. Os botões de WhatsApp, Instagram, Google Maps e Waze só levam a esses serviços quando você clica, e cada um tem a sua própria política.',
      },
      {
        ul: [
          { text: 'Política de privacidade da Geoapify', href: 'https://www.geoapify.com/privacy-policy/' },
          { text: 'Política de privacidade da OpenFreeMap', href: 'https://openfreemap.org/privacy/' },
          { text: 'Política de privacidade da Mapterhorn', href: 'https://mapterhorn.com/privacy-policy/' },
          { text: 'Política de privacidade do Google', href: 'https://policies.google.com/privacy' },
          { text: 'Política de privacidade do Waze', href: 'https://www.waze.com/legal/privacy' },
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
      { p: 'Última atualização: 13 de dezembro de 2026.' },
    ],
  },
];
