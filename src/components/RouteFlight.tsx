// O mapa 3D da prévia do caminho: relevo, a linha desenhada aos poucos e a câmera atrás do carro.
// Só é baixado no clique (import dinâmico em RoutePreview): o MapLibre não entra no carregamento
// inicial nem roda no servidor. Se o mapa não abrir, o erro sobe para o error boundary de
// RoutePreview e o painel em texto segue só.
import { useEffect, useRef, useState, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import type { ExpressionSpecification, Map as MapLibreMap, Marker, RasterDEMSourceSpecification } from 'maplibre-gl';
import { CarFront, Pause, Play, RotateCcw } from 'lucide-react';
import { Map, MapMarker, MarkerContent, useMap, useMapLib } from '@/components/ui/map';
import { buildRouteTrack, trackBearing, trackBounds, trackPoint, type Route } from '@/lib/route';

// Declarado aqui, e não pelo tilejson do Mapterhorn: no Brasil o relevo só existe até o zoom 12,
// e sem esse teto o mapa pede o 13 e recebe 404.
const RELIEF: RasterDEMSourceSpecification = {
  type: 'raster-dem',
  tiles: ['https://tiles.mapterhorn.com/{z}/{x}/{y}.webp'],
  encoding: 'terrarium',
  tileSize: 512,
  maxzoom: 12,
  attribution: '<a href="https://mapterhorn.com/attribution" target="_blank" rel="noopener">© Mapterhorn</a>',
};
const RELIEF_EXAGGERATION = 1.5;
const CHASE_PITCH = 68;

// As cores do site (global.css) em hex: o estilo do mapa não lê variáveis CSS.
const INK = '#0b2519';
const CORAL = '#eb6d46';
const CREAM = '#faf3e3';
const ROUTE_LINES = [
  // Contorno escuro: o coral sozinho some sobre o mapa claro.
  { id: 'rota-contorno', color: INK, width: 9 },
  { id: 'rota-linha', color: CORAL, width: 5 },
] as const;
const ROUTE_LAYERS = ['rota-guia', ...ROUTE_LINES.map((line) => line.id)];

const LOCALE = {
  'AttributionControl.ToggleAttribution': 'Mostrar ou ocultar os créditos do mapa',
  'Map.Title': 'Mapa',
  'Marker.Title': 'Marcador no mapa',
  'CooperativeGesturesHandler.WindowsHelpText': 'Use Ctrl + rolagem para aproximar o mapa',
  'CooperativeGesturesHandler.MacHelpText': 'Use ⌘ + rolagem para aproximar o mapa',
  'CooperativeGesturesHandler.MobileHelpText': 'Use dois dedos para mover o mapa',
};

/** A linha pintada até a fração do percurso e transparente dali em diante. */
const drawnUntil = (color: string, fraction: number): ExpressionSpecification => [
  'step',
  ['line-progress'],
  color,
  fraction,
  'rgba(0,0,0,0)',
];

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** A primeira camada do estilo que existir: os ids são do OpenFreeMap, não nossos. */
const firstLayer = (map: MapLibreMap, ids: string[]) => ids.find((id) => map.getLayer(id));

function addRelief(map: MapLibreMap) {
  // Fontes separadas para o relevo e para a sombra, como a documentação do MapLibre recomenda.
  map.addSource('relevo', RELIEF);
  map.addSource('relevo-sombra', RELIEF);
  map.setTerrain({ source: 'relevo', exaggeration: RELIEF_EXAGGERATION });
  map.addLayer(
    {
      id: 'relevo-sombra',
      type: 'hillshade',
      source: 'relevo-sombra',
      paint: { 'hillshade-exaggeration': 0.4, 'hillshade-shadow-color': INK },
    },
    firstLayer(map, ['waterway_tunnel', 'waterway_river', 'water']),
  );
  map.setSky({
    'sky-color': '#8cc0e6',
    'horizon-color': CREAM,
    'fog-color': CREAM,
    'sky-horizon-blend': 0.6,
    'horizon-fog-blend': 0.7,
    'fog-ground-blend': 0.4,
  });
}

function addRoute(map: MapLibreMap, route: Route) {
  map.addSource('rota', {
    type: 'geojson',
    // `line-progress` do gradiente: é ele que desenha a linha aos poucos.
    lineMetrics: true,
    data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: route.coordinates } },
  });
  // Abaixo dos nomes do mapa, para a linha não cobrir o que se lê.
  const below = firstLayer(map, ['waterway_line_label', 'poi_r20']);
  const layout = { 'line-cap': 'round', 'line-join': 'round' } as const;
  map.addLayer(
    { id: 'rota-guia', type: 'line', source: 'rota', layout, paint: { 'line-color': INK, 'line-opacity': 0.3, 'line-width': 3 } },
    below,
  );
  for (const { id, color, width } of ROUTE_LINES) {
    map.addLayer(
      { id, type: 'line', source: 'rota', layout, paint: { 'line-width': width, 'line-gradient': drawnUntil(color, 0) } },
      below,
    );
  }
}

type FlightState = 'carregando' | 'voando' | 'pausado' | 'fim';

interface FlightUi {
  onState: (state: FlightState) => void;
  bar: () => HTMLElement | null;
}

/**
 * O voo: a fração do percurso é função só do tempo tocado, então pausar, retomar e rever são
 * mexer em `elapsed`.
 */
function createFlight(map: MapLibreMap, route: Route, car: Marker, ui: FlightUi) {
  const track = buildRouteTrack(route.coordinates);
  const bounds = trackBounds(track.points);
  // Rota longa voa por mais tempo e mais do alto: o mapa precisa carregar à frente.
  const duration = clamp(route.distanceKm * 0.42, 16, 48) * 1000;
  const kmPerSecond = route.distanceKm / (duration / 1000);
  const zoom = clamp(15.2 - Math.log2(kmPerSecond * 3), 8.5, 14);
  // Quanto a câmera olha à frente: cerca de 1,4 s de estrada.
  const reach = clamp((kmPerSecond * 1.4) / route.distanceKm, 0.004, 0.08);

  let elapsed = 0;
  let last = 0;
  let frame = 0;
  let run = 0;
  let flying = false;

  const pose = (fraction: number) => ({
    center: trackPoint(track, fraction),
    bearing: trackBearing(track, fraction, reach),
    pitch: CHASE_PITCH,
    zoom,
  });

  function draw(fraction: number) {
    for (const { id, color } of ROUTE_LINES) {
      map.setPaintProperty(id, 'line-gradient', drawnUntil(color, fraction), { validate: false });
    }
    car.setLngLat(trackPoint(track, fraction));
    const bar = ui.bar();
    if (bar) bar.style.transform = `scaleX(${fraction})`;
  }

  function tick(now: number) {
    // Aba em segundo plano não acumula tempo: o voo retoma de onde parou.
    elapsed += Math.min(now - last, 100);
    last = now;
    const fraction = Math.min(elapsed / duration, 1);
    draw(fraction);
    if (fraction < 1) {
      map.jumpTo(pose(fraction));
      frame = requestAnimationFrame(tick);
      return;
    }
    flying = false;
    ui.onState('fim');
    frameAll(3200);
  }

  /** A rota inteira em quadro. Depois do voo, olhando da origem para o destino; parada, com o norte para cima. */
  function frameAll(durationMs: number, bearing = trackBearing(track, 0.5, 0.5)) {
    const side = Math.min(64, map.getContainer().clientWidth * 0.14);
    map.fitBounds(bounds, {
      // Embaixo fica a barra de controles: a partida não pode sumir atrás dela.
      padding: { top: side, right: side, left: side, bottom: side + 56 },
      pitch: 45,
      bearing,
      duration: durationMs,
    });
  }

  function play() {
    if (elapsed >= duration) elapsed = 0;
    run += 1;
    const current = run;
    cancelAnimationFrame(frame);
    const fraction = elapsed / duration;
    draw(fraction);
    flying = true;
    ui.onState('voando');
    // Da vista em que o mapa estiver até atrás do carro, e então segue.
    map.flyTo({ ...pose(fraction), duration: fraction === 0 ? 2600 : 900 });
    map.once('moveend', () => {
      if (current !== run) return;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    });
  }

  return {
    play,
    /** `byGesture`: quem pegou o mapa com a mão já parou a câmera; `map.stop()` cortaria o gesto. */
    pause(byGesture = false) {
      if (!flying) return;
      flying = false;
      run += 1;
      cancelAnimationFrame(frame);
      if (!byGesture) map.stop();
      ui.onState('pausado');
    },
    replay() {
      elapsed = 0;
      play();
    },
    /** Sem voo (`prefers-reduced-motion`): a rota já desenhada e enquadrada. */
    still() {
      draw(1);
      frameAll(0, 0);
      ui.onState('fim');
    },
    destroy() {
      run += 1;
      cancelAnimationFrame(frame);
    },
  };
}

type Flight = ReturnType<typeof createFlight>;

interface LayerProps {
  route: Route;
  still: boolean;
  flight: RefObject<Flight | null>;
  bar: RefObject<HTMLDivElement | null>;
  flying: boolean;
  onState: (state: FlightState) => void;
}

/** Filho do <Map>: põe relevo, rota e carro no mapa e conduz o voo. */
function FlightLayer({ route, still, flight, bar, flying, onState }: LayerProps) {
  const { map, isLoaded } = useMap();
  const { Marker } = useMapLib();
  const [carElement] = useState(() => document.createElement('div'));

  useEffect(() => {
    if (!map || !isLoaded) return;
    // Os créditos completos ficam no painel de texto; no mapa começam recolhidos, para não
    // cobrir os controles no celular. O botão (i) continua lá.
    const credits = map.getContainer().querySelector('.maplibregl-ctrl-attrib');
    credits?.classList.remove('maplibregl-compact-show');
    credits?.removeAttribute('open');
    try {
      addRelief(map);
    } catch {
      // Relevo indisponível: a rota segue no mapa plano.
    }
  }, [map, isLoaded]);

  useEffect(() => {
    if (!map || !isLoaded) return;
    addRoute(map, route);
    // O morro na frente não esconde o carro: é por ele que se acompanha o voo.
    const car = new Marker({ element: carElement, opacityWhenCovered: 1 }).setLngLat(route.coordinates[0]!).addTo(map);
    const current = createFlight(map, route, car, { onState, bar: () => bar.current });
    flight.current = current;
    if (still) current.still();
    else current.play();
    // Quem move o mapa quer olhar em volta: o voo espera. Só gesto da pessoa traz `originalEvent`.
    const onUserMove = (event: { originalEvent?: unknown }) => {
      if (event.originalEvent) current.pause(true);
    };
    map.on('movestart', onUserMove);
    return () => {
      current.destroy();
      flight.current = null;
      car.remove();
      try {
        map.off('movestart', onUserMove);
        for (const id of ROUTE_LAYERS) if (map.getLayer(id)) map.removeLayer(id);
        if (map.getSource('rota')) map.removeSource('rota');
      } catch {
        // O mapa já foi desmontado junto.
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, isLoaded, route, still]);

  return createPortal(
    <span className="relative grid size-11 place-items-center">
      {flying ? <span className="absolute inset-1.5 rounded-full bg-coral/60 motion-safe:animate-ping" /> : null}
      <span className="relative grid size-9 place-items-center rounded-full border-2 border-cream bg-ink text-cream shadow-lg">
        <CarFront className="size-[1.125rem]" aria-hidden />
      </span>
    </span>,
    carElement,
  );
}

interface Props {
  route: Route;
  /** Rótulo do ponto do sítio no mapa. */
  place: string;
  destination: { lat: number; lng: number };
  /** Texto alternativo do mapa. */
  label: string;
}

const control =
  'inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors disabled:opacity-50';

export default function RouteFlight({ route, place, destination, label }: Props) {
  const flight = useRef<Flight | null>(null);
  const bar = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<FlightState>('carregando');
  const [still] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [bounds] = useState(() => trackBounds(route.coordinates));
  const flying = state === 'voando';
  const start = route.coordinates[0]!;

  return (
    // O CSS do MapLibre põe `position: relative` no contêiner do mapa: a altura vem do palco
    // (altura explícita em RoutePreview), não de `absolute inset-0`.
    <div className="relative size-full" data-ground="night" role="group" aria-label={label}>
      <Map
        // O estilo (OpenFreeMap) é o padrão de ui/map.tsx, igual no claro e no escuro.
        theme="light"
        bounds={bounds}
        fitBoundsOptions={{ padding: 48 }}
        maxPitch={80}
        // Um dedo rola a página, dois movem o mapa; no computador, Ctrl + rolagem aproxima.
        cooperativeGestures
        locale={LOCALE}
      >
        <FlightLayer
          route={route}
          still={still}
          flight={flight}
          bar={bar}
          flying={flying}
          onState={setState}
        />
        <MapMarker longitude={start[0]} latitude={start[1]}>
          <MarkerContent className="cursor-default">
            <span className="block size-3.5 rounded-full border-[3px] border-ink bg-cream shadow-sm" />
          </MarkerContent>
        </MapMarker>
        <MapMarker longitude={destination.lng} latitude={destination.lat} anchor="bottom" opacityWhenCovered={1}>
          <MarkerContent className="cursor-default">
            <span className="flex flex-col items-center">
              <span className="rounded-full bg-ink px-3 py-1 text-xs font-semibold whitespace-nowrap text-cream shadow-md">
                {place}
              </span>
              <span className="h-3 w-0.5 bg-ink" />
              <span className="size-3 rounded-full border-2 border-ink bg-coral" />
            </span>
          </MarkerContent>
        </MapMarker>
      </Map>

      {state === 'carregando' ? (
        <p role="status" className="sr-only">
          Carregando o mapa…
        </p>
      ) : null}

      {still || state === 'carregando' ? null : (
        // À direita sobra espaço para o botão de créditos do mapa.
        <div className="absolute right-12 bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-night/90 p-1.5 text-cream shadow-lg">
          <button
            type="button"
            className={`${control} bg-cream text-ink hover:bg-amber`}
            onClick={() => (flying ? flight.current?.pause() : flight.current?.play())}
          >
            {flying ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
            {flying ? 'Pausar' : 'Reproduzir'}
          </button>
          <button type="button" className={`${control} hover:bg-cream/15`} onClick={() => flight.current?.replay()}>
            <RotateCcw className="size-4" aria-hidden />
            Rever
          </button>
          <div className="mr-2 ml-1 h-1 min-w-6 flex-1 overflow-hidden rounded-full bg-cream/25" aria-hidden>
            {/* `scale-x-0` do Tailwind é a propriedade `scale`, que multiplicaria o `transform` do voo por zero. */}
            <div ref={bar} className="h-full origin-left bg-amber" style={{ transform: 'scaleX(0)' }} />
          </div>
        </div>
      )}
    </div>
  );
}
