// node --test tests/  (npm test). Sem rede: o fetch é trocado por uma resposta de mentira.
import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { site } from '../src/data/site.ts';
import { buildRouteTrack, formatDuration, formatKm, shapeRoute, trackPoint } from '../src/lib/route.ts';

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const geoapify = (coordinates, type = 'MultiLineString') => ({
  features: [{ geometry: { type, coordinates }, properties: { distance: 61234, time: 3905 } }],
});

test('shapeRoute junta os trechos, tira ponto repetido e mede o fim da linha até o sítio', () => {
  const end = [site.geo.lng + 0.001, site.geo.lat];
  const route = shapeRoute(
    geoapify([
      [
        [-40.3358512, -20.3196249],
        [-40.4, -20.5],
      ],
      [[-40.4, -20.5], end],
    ]),
    site.geo,
  );
  assert.deepEqual(route.coordinates[0], [-40.33585, -20.31962]);
  assert.equal(route.coordinates.length, 3);
  assert.equal(route.distanceKm, 61.2);
  assert.equal(route.minutes, 65);
  assert.ok(route.gapMeters > 95 && route.gapMeters < 110, `gap ${route.gapMeters}`);
});

test('shapeRoute recusa resposta sem caminho', () => {
  assert.throws(() => shapeRoute({ features: [] }, site.geo));
  assert.throws(() => shapeRoute(geoapify([[[-40.4, -20.5]]]), site.geo));
});

test('texto da distância e do tempo', () => {
  assert.equal(formatKm(61.2), '61 km');
  assert.equal(formatKm(8.4), '8,4 km');
  assert.equal(formatDuration(65), '1h05');
  assert.equal(formatDuration(58), '1h00');
  assert.equal(formatDuration(18), '18 min');
});

test('trackPoint anda pela linha na proporção do percurso', () => {
  const track = buildRouteTrack([
    [0, 0],
    [1, 0],
    [3, 0],
  ]);
  assert.deepEqual(trackPoint(track, 0), [0, 0]);
  assert.deepEqual(trackPoint(track, 0.5), [1.5, 0]);
  assert.deepEqual(trackPoint(track, 2), [3, 0]);
});

/* A função da Netlify */

const call = async (body, { key = 'chave-de-teste', headers = {} } = {}) => {
  globalThis.Netlify = { env: { get: () => key } };
  const { default: handler } = await import('../netlify/functions/rota.ts');
  return handler(
    new Request('https://exemplo.test/api/rota', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  );
};

test('a função arredonda a posição antes de chamar o serviço e usa o destino do site', async () => {
  let asked;
  globalThis.fetch = async (url) => {
    asked = String(url);
    return Response.json(geoapify([[-40.3358, -20.3196], [site.geo.lng, site.geo.lat]], 'LineString'));
  };
  const response = await call({ lat: -20.3196249, lng: -40.3358512 });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.ok(asked.includes(`waypoints=-20.32,-40.336|${site.geo.lat},${site.geo.lng}&`), asked);
  const route = await response.json();
  assert.equal(route.gapMeters, 0);
  assert.equal(route.coordinates.length, 2);
});

test('a função recusa posição inválida, de fora do Brasil ou vinda de outro site, sem chamar o serviço', async () => {
  globalThis.fetch = async () => assert.fail('não era para chamar o serviço de rota');
  assert.equal((await call('isto não é json')).status, 422);
  assert.equal((await call({ lat: '-20.3', lng: -40.3 })).status, 422);
  assert.equal((await call({ lat: 48.85, lng: 2.35 })).status, 422);
  assert.equal((await call({ lat: -20.3, lng: -40.3 }, { headers: { origin: 'https://outro.test' } })).status, 403);
  assert.equal((await call({ lat: -20.3, lng: -40.3 }, { key: '' })).status, 503);
});

test('falha do serviço de rota vira 502, sem detalhe', async () => {
  globalThis.fetch = async () => new Response('quota', { status: 429 });
  const response = await call({ lat: -20.3, lng: -40.3 });
  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), { error: 'rota' });
});
