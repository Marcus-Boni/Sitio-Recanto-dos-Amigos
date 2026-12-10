// Prévia do caminho até o sítio: o que a função da Netlify, o script das rotas prontas e o mapa
// têm em comum. Sem import com "@/": a função e o script (Node) leem este arquivo direto.

export type LngLat = [number, number];

export interface Route {
  /** [lng, lat], da origem ao destino. */
  coordinates: LngLat[];
  distanceKm: number;
  /** De carro, sem trânsito. */
  minutes: number;
  /** Do fim da linha até o ponto do sítio, em metros: a estrada final pode não estar no mapa. */
  gapMeters: number;
}

type Point = { lat: number; lng: number };

/** Três casas decimais, cerca de 100 m: a posição exata do visitante não sai do aparelho. */
export const roundCoord = (value: number) => Math.round(value * 1000) / 1000;

/** O Brasil, com folga. Fora dele não há caminho de carro que valha mostrar. */
export const inBrazil = (lat: number, lng: number) => lat >= -34 && lat <= 5.5 && lng >= -74 && lng <= -34;

export function metersBetween([lng1, lat1]: LngLat, [lng2, lat2]: LngLat) {
  const rad = Math.PI / 180;
  const a =
    Math.sin(((lat2 - lat1) * rad) / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(((lng2 - lng1) * rad) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(a));
}

/* -------------------------------------------------------------------------- */
/* Serviço de rota (Geoapify): só o servidor e o script chamam, nunca o navegador */
/* -------------------------------------------------------------------------- */

type RoutingResponse = {
  features?: { geometry?: { type?: string; coordinates?: unknown }; properties?: { distance?: number; time?: number } }[];
};

/** `traffic` fica no padrão do serviço (free_flow): é a estimativa sem trânsito que a tela promete. */
export async function fetchRoute(origin: Point, destination: Point, apiKey: string): Promise<Route> {
  const waypoints = `${origin.lat},${origin.lng}|${destination.lat},${destination.lng}`;
  const response = await fetch(
    `https://api.geoapify.com/v1/routing?waypoints=${waypoints}&mode=drive&apiKey=${encodeURIComponent(apiKey)}`,
    { signal: AbortSignal.timeout(9000) },
  );
  // O erro não leva a URL: ela tem a chave e a posição.
  if (!response.ok) throw new Error(`Serviço de rota respondeu ${response.status}`);
  return shapeRoute(await response.json(), destination);
}

const round5 = (value: number) => Math.round(value * 1e5) / 1e5;

// shortcut: a linha vai inteira, sem simplificar; se uma rota longa pesar no celular, simplificar aqui.
export function shapeRoute(data: RoutingResponse, destination: Point): Route {
  const feature = data.features?.[0];
  const { type, coordinates } = feature?.geometry ?? {};
  // Um trecho por parada: com origem e destino vem um só, mas o formato é de vários.
  const legs = (type === 'LineString' ? [coordinates] : type === 'MultiLineString' ? coordinates : []) as number[][][];
  const points: LngLat[] = [];
  for (const [lng, lat] of legs.flat()) {
    const point: LngLat = [round5(lng!), round5(lat!)];
    const last = points.at(-1);
    if (!last || last[0] !== point[0] || last[1] !== point[1]) points.push(point);
  }
  const { distance = 0, time = 0 } = feature?.properties ?? {};
  if (points.length < 2 || !(distance > 0) || !(time > 0)) throw new Error('Serviço de rota não devolveu um caminho');
  return {
    coordinates: points,
    distanceKm: Math.round(distance / 100) / 10,
    minutes: Math.round(time / 60),
    gapMeters: Math.round(metersBetween(points.at(-1)!, [destination.lng, destination.lat])),
  };
}

/* -------------------------------------------------------------------------- */
/* Texto                                                                       */
/* -------------------------------------------------------------------------- */

export function formatKm(km: number) {
  return `${km.toLocaleString('pt-BR', { maximumFractionDigits: km < 10 ? 1 : 0 })} km`;
}

/** "25 min" ou "1h05". Acima de 20 min arredonda para 5: é estimativa, não cronômetro. */
export function formatDuration(minutes: number) {
  const rounded = minutes > 20 ? Math.round(minutes / 5) * 5 : Math.max(1, Math.round(minutes));
  const hours = Math.floor(rounded / 60);
  const rest = rounded % 60;
  return hours === 0 ? `${rest} min` : `${hours}h${String(rest).padStart(2, '0')}`;
}

/* -------------------------------------------------------------------------- */
/* O percurso do voo no mapa                                                   */
/* -------------------------------------------------------------------------- */

export interface RouteTrack {
  points: LngLat[];
  /** Fração do percurso em cada ponto, de 0 a 1. */
  at: number[];
}

const mercatorY = (lat: number) => 0.5 - Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / (2 * Math.PI);

/**
 * A fração é medida no plano Mercator, como o `line-progress` do mapa: assim o marcador fica
 * exatamente na ponta da linha desenhada.
 */
export function buildRouteTrack(points: LngLat[]): RouteTrack {
  const at = [0];
  for (let index = 1; index < points.length; index += 1) {
    const [lng, lat] = points[index]!;
    const [prevLng, prevLat] = points[index - 1]!;
    at.push(at[index - 1]! + Math.hypot((lng - prevLng) / 360, mercatorY(lat) - mercatorY(prevLat)));
  }
  const total = at.at(-1) || 1;
  return { points, at: at.map((distance) => distance / total) };
}

export function trackPoint({ points, at }: RouteTrack, fraction: number): LngLat {
  const target = Math.min(Math.max(fraction, 0), 1);
  let low = 0;
  let high = at.length - 1;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (at[middle]! <= target) low = middle;
    else high = middle;
  }
  const [fromLng, fromLat] = points[low]!;
  const [toLng, toLat] = points[high]!;
  const span = at[high]! - at[low]!;
  const ratio = span > 0 ? (target - at[low]!) / span : 0;
  return [fromLng + (toLng - fromLng) * ratio, fromLat + (toLat - fromLat) * ratio];
}

/**
 * Para onde a estrada aponta em volta da fração, em graus (0 = norte). É a corda entre um ponto
 * atrás e outro à frente: na serra a câmera acompanha a direção geral, não cada curva.
 */
export function trackBearing(track: RouteTrack, fraction: number, reach: number) {
  const [fromLng, fromLat] = trackPoint(track, fraction - reach / 3);
  const [toLng, toLat] = trackPoint(track, fraction + reach);
  const degrees = (Math.atan2((toLng - fromLng) / 360, mercatorY(fromLat) - mercatorY(toLat)) * 180) / Math.PI;
  return (degrees + 360) % 360;
}

export function trackBounds(points: LngLat[]): [LngLat, LngLat] {
  let west = 180;
  let south = 90;
  let east = -180;
  let north = -90;
  for (const [lng, lat] of points) {
    west = Math.min(west, lng);
    east = Math.max(east, lng);
    south = Math.min(south, lat);
    north = Math.max(north, lat);
  }
  return [
    [west, south],
    [east, north],
  ];
}
