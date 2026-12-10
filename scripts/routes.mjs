// Gera src/data/routes.json: o caminho de cada ponto de partida pronto (departures, em site.ts)
// até o sítio. Rode de novo quando mudar um ponto de partida ou a estrada mudar.
//
//   PowerShell:  $env:GEOAPIFY_API_KEY = 'sua-chave'; npm run routes
//   bash:        GEOAPIFY_API_KEY='sua-chave' npm run routes
//
// A chave fica só no terminal; nunca vai para o repositório.
import { writeFile } from 'node:fs/promises';
import { departures, site } from '../src/data/site.ts';
import { fetchRoute } from '../src/lib/route.ts';

const key = process.env.GEOAPIFY_API_KEY;
if (!key) {
  console.error('Defina GEOAPIFY_API_KEY antes de rodar (veja o topo de scripts/routes.mjs).');
  process.exit(1);
}

const routes = [];
for (const { id, name, lat, lng } of departures) {
  const route = await fetchRoute({ lat, lng }, site.geo, key);
  routes.push({ id, ...route });
  console.log(`${name}: ${route.distanceKm} km, ${route.minutes} min, fim da linha a ${route.gapMeters} m do sítio`);
}

await writeFile(
  new URL('../src/data/routes.json', import.meta.url),
  `${JSON.stringify({ generatedAt: new Date().toISOString().slice(0, 10), routes })}\n`,
);
console.log('Gravado em src/data/routes.json. Confira e faça o commit.');
