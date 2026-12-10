// Todo o conteúdo do site mora aqui. Dados vindos do site antigo; nada de preço,
// capacidade ou regras, que não estavam lá.

const whatsappNumber = '5527999279173';
const whatsappLink = (text: string) => `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(text)}`;

// O ponto do sítio. Fonte única: os links de mapa, o JSON-LD e o destino da rota saem daqui.
const geo = { lat: -20.6176709, lng: -40.5817736 };
const latLng = `${geo.lat},${geo.lng}`;

export const site = {
  name: 'Sítio Recanto dos Amigos',
  shortName: 'Recanto dos Amigos',
  title: 'Sítio Recanto dos Amigos | Sítio para alugar em Guarapari, ES',
  description:
    'Sítio para alugar no interior de Guarapari, ES: piscina adulto e infantil, churrasqueira, riacho no quintal e casa com duas suítes. Consulte datas pelo WhatsApp.',
  region: 'Buenos Aires, interior de Guarapari — ES',
  address: {
    street: 'Buenos Aires, Rota da Ferradura',
    reference: 'Próximo ao Sítio Riacho das Pedras',
    city: 'Guarapari',
    state: 'ES',
    postalCode: '29200-000',
  },
  geo,
  phone: '(27) 99927-9173',
  phoneE164: '+5527999279173',
  phoneHref: 'tel:+5527999279173',
  whatsapp: whatsappLink('Olá! Vi o site e gostaria de consultar datas e valores no Sítio Recanto dos Amigos.'),
  whatsappLocation: whatsappLink('Olá! Vi o site e gostaria de receber a localização do Sítio Recanto dos Amigos.'),
  instagram: 'https://www.instagram.com/recan.todosamigos',
  googleReviews: 'https://g.co/kgs/vSM7BFt',
  mapsLink: `https://www.google.com/maps/search/?api=1&query=${latLng}`,
  // Rota de carro com o destino preenchido; a origem fica por conta do aplicativo.
  mapsDirections: `https://www.google.com/maps/dir/?api=1&destination=${latLng}&travelmode=driving`,
  wazeLink: `https://waze.com/ul?ll=${latLng}&navigate=yes`,
} as const;

// Pontos de partida prontos da prévia do caminho ("Como chegar"), para quem não quer ou não
// consegue informar a localização. As rotas ficam em routes.json, geradas por `npm run routes`.
export const departures = [
  { id: 'vitoria', name: 'Vitória', detail: 'Centro', lat: -20.31962, lng: -40.33585 },
  { id: 'vila-velha', name: 'Vila Velha', detail: 'Centro', lat: -20.33608, lng: -40.2931 },
  { id: 'guarapari', name: 'Guarapari', detail: 'Centro', lat: -20.67188, lng: -40.49846 },
  { id: 'aeroporto', name: 'Aeroporto de Vitória', detail: 'terminal de passageiros', lat: -20.26557, lng: -40.2824 },
] as const;

export const nav = [
  { href: '#dia', label: 'O dia' },
  { href: '#casa', label: 'A casa' },
  { href: '#tem', label: 'O que tem' },
  { href: '#galeria', label: 'Galeria' },
  { href: '#chegar', label: 'Como chegar' },
] as const;

// Formas de alugar (PRODUCT.md). As condições de cada uma são combinadas pelo WhatsApp.
// Cada uma abre o WhatsApp com a mensagem já no assunto.
export const modalities = [
  {
    name: 'Day use',
    detail: 'Para passar só o dia no sítio.',
    whatsapp: whatsappLink('Olá! Vi o site e gostaria de consultar datas e valores para um day use no Sítio Recanto dos Amigos.'),
  },
  {
    name: 'Pernoite ou fim de semana',
    detail: 'Dormindo na casa, com as duas suítes.',
    whatsapp: whatsappLink('Olá! Vi o site e gostaria de consultar datas e valores para um pernoite ou fim de semana no Sítio Recanto dos Amigos.'),
  },
  {
    name: 'Eventos',
    detail: 'Com as condições combinadas pelo WhatsApp.',
    whatsapp: whatsappLink('Olá! Vi o site e gostaria de consultar datas e condições para um evento no Sítio Recanto dos Amigos.'),
  },
] as const;

// O que o site não publica porque o dono ainda não decidiu (PRODUCT.md). Agentes leem isto
// para não preencher a lacuna com chute.
export const unpublished = 'preço, capacidade máxima, horários de entrada e saída e regras da casa (pets, som etc.)';

export const houseFeatures = [
  '2 suítes com vista para a mata',
  'Banheiro privativo em cada suíte',
  'Sala de estar espaçosa',
  'Varanda com vista panorâmica',
  'Cozinha equipada',
  'TV com canais a cabo',
  'Wi-Fi em toda a casa',
] as const;

export const amenities = [
  { name: 'Piscina adulto e infantil', detail: 'Com mesas e ombrelones na beira.' },
  { name: 'Churrasqueira completa', detail: 'No quiosque Nosso Cantinho, com rede e mesas.' },
  { name: 'Riacho no quintal', detail: 'Um caminho de pedras leva do gramado até a água.' },
  { name: 'Gramado e parquinho', detail: 'Balanço e gangorra de madeira, à sombra das palmeiras.' },
  { name: 'Área gourmet', detail: 'Cozinha aberta e mesa grande ao lado da piscina.' },
  { name: 'Chuveirões e banheiros externos', detail: 'Para sair da piscina sem molhar a casa.' },
  { name: 'Horta orgânica', detail: 'Cultivada no próprio sítio.' },
  { name: 'Estacionamento', detail: 'Para chegar e esquecer o carro.' },
  { name: 'Wi-Fi', detail: 'Para quem precisa dar notícia.' },
] as const;

export const activities = [
  { name: 'Trilhas na mata', detail: 'Caminhos ao redor do sítio, entre a fauna e a flora da região.' },
  { name: 'Observação de aves', detail: 'O melhor horário é logo ao amanhecer.' },
  { name: 'Fotografia de paisagem', detail: 'A montanha e a mata rendem foto a qualquer hora.' },
  { name: 'Acampamento noturno', detail: 'Uma noite rústica sob as estrelas.' },
] as const;

export const reviews = [
  {
    name: 'Isadora Boni',
    date: 'Maio de 2025',
    text: 'Lugar maravilhoso, perto da natureza, piscina grande, área pra churrasco rústica linda, espaço grande de gramado e suítes novas lindas. A vista da pedra e o acesso ao rio é o diferencial. Recomendo.',
  },
  {
    name: 'Valquiria Galvão',
    date: 'Novembro de 2024',
    text: 'Espaço maravilhoso! Suítes novas, vista linda, piscina bonita e aconchegante. Ótimo para relaxar em família, com espaço de gramado extenso e área de churrasco. Acesso ao rio.',
  },
  {
    name: 'Jeferson Souza',
    date: 'Janeiro de 2025',
    text: 'Local muito agradável… atendeu todas minhas expectativas, sendo que a principal delas era ter paz!',
  },
  {
    name: 'Irene Santos',
    date: 'Março de 2022',
    text: 'Um lugar maravilhoso, que exala tranquilidade, um lugar de reflexão, lazer… Amei, quero voltar em breve.',
  },
] as const;
