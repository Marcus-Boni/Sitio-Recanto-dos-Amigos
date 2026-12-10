// Os pontos de partida que já têm rota gerada (routes.json), sem a linha: só o que o texto mostra.
// Usado no build (Location.astro e as cópias em Markdown). A linha de cada rota só é baixada pelo
// mapa, no clique; por isso a ilha React não importa este arquivo.
import file from './routes.json';
import { departures } from './site';
import type { Route } from '@/lib/route';

export type StoredRoute = Route & { id: string };

const stored = file.routes as StoredRoute[];

export const presets = departures.flatMap(({ id, name, detail }) => {
  const route = stored.find((r) => r.id === id);
  return route ? [{ id, name, detail, distanceKm: route.distanceKm, minutes: route.minutes }] : [];
});

export type Preset = (typeof presets)[number];
