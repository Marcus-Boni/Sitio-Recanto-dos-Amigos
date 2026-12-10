// POST /api/rota: o caminho de carro da posição do visitante até o sítio.
// A posição já chega arredondada do navegador (cerca de 100 m) e é arredondada de novo aqui; o
// destino é sempre site.geo. Nada é guardado nem vai para log: este arquivo não tem console.* de
// propósito, e a posição vem no corpo do pedido, que a Netlify não registra (a URL, sim).
import { site } from '../../src/data/site.ts';
import { fetchRoute, inBrazil, roundCoord } from '../../src/lib/route.ts';

declare const Netlify: { env: { get(name: string): string | undefined } };

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });

export default async (request: Request) => {
  // Só a própria página chama: outro site não gasta a cota do serviço de rota por aqui.
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return json({ error: 'origem' }, 403);

  const key = Netlify.env.get('GEOAPIFY_API_KEY');
  if (!key) return json({ error: 'indisponivel' }, 503);

  const body = await request.json().catch(() => null);
  if (typeof body?.lat !== 'number' || typeof body?.lng !== 'number') return json({ error: 'posicao' }, 422);
  const lat = roundCoord(body.lat);
  const lng = roundCoord(body.lng);
  if (!inBrazil(lat, lng)) return json({ error: 'posicao' }, 422);

  try {
    return json(await fetchRoute({ lat, lng }, site.geo, key));
  } catch {
    return json({ error: 'rota' }, 502);
  }
};

export const config = {
  path: '/api/rota',
  method: 'POST',
  // Por IP: uma pessoa não precisa de mais que isto, e um laço não esgota a cota do dia.
  rateLimit: { windowLimit: 20, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
