// "Como chegar": o painel do caminho até o sítio. Mostra distância e tempo em texto e, no clique,
// baixa o mapa 3D (RouteFlight). O painel não depende do mapa: se ele falhar, o texto e os botões
// de navegação continuam valendo.
//
// Privacidade: a localização só é pedida no clique, é arredondada aqui (cerca de 100 m) antes de
// sair do aparelho, vai no corpo de um POST para a função do próprio site e não é guardada em
// lugar nenhum (nem localStorage): vive só na memória desta página.
import { Component, lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowUpRight, LoaderCircle, LocateFixed, Play } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import type { Preset, StoredRoute } from '@/data/routes';
import { formatDuration, formatKm, roundCoord, type Route } from '@/lib/route';
import { trackEvent } from '@/scripts/analytics';

const RouteFlight = lazy(() => import('./RouteFlight'));

/** Acima disto o fim da linha está longe demais do sítio para fingir precisão. */
const GAP_WARNING_METERS = 150;

interface Props {
  /** Nome curto do sítio, para o marcador e os textos. */
  place: string;
  destination: { lat: number; lng: number };
  presets: Preset[];
  links: { maps: string; waze: string; whatsapp: string; privacy: string };
  /** A foto que ocupa o palco antes de o mapa abrir. */
  children?: ReactNode;
}

type Status = 'idle' | 'locating' | 'routing' | 'denied' | 'unavailable' | 'failed';
type Trip = { id: string; from: string; route: Route };

/** O mapa pode não abrir (sem WebGL, arquivo que não baixou): o painel segue sem ele. */
class MapBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

const stageNote = 'grid size-full place-items-center bg-night px-8 py-8 text-center text-cream-dim';

export default function RoutePreview({ place, destination, presets, links, children }: Props) {
  const [status, setStatus] = useState<Status>('idle');
  const [trip, setTrip] = useState<Trip | null>(null);
  const [mapFailed, setMapFailed] = useState(false);
  // Negou uma vez: o botão some até recarregar a página. Nada de pedir a permissão em laço.
  const [denied, setDenied] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const busy = status === 'locating' || status === 'routing';
  // Com uma rota pronta na tela, a lista também oferece voltar para "minha casa".
  const offerHome = trip !== null && trip.id !== 'me' && !denied;

  function show(id: string, from: string, route: Route) {
    setMapFailed(false);
    setTrip({ id, from, route });
    setStatus('idle');
  }

  // O mapa e os avisos saem no palco, que pode ter ficado para cima de quem tocou num ponto da lista.
  function reveal() {
    const element = stage.current;
    if (!element) return;
    const { top, bottom } = element.getBoundingClientRect();
    if (top >= 88 && bottom <= window.innerHeight) return;
    if (window.lenis) window.lenis.scrollTo(element, { offset: -88 });
    else element.scrollIntoView({ block: 'start' });
  }

  useEffect(() => {
    if (!trip) return;
    stage.current?.focus({ preventScroll: true });
    reveal();
  }, [trip]);

  function locate() {
    if (!('geolocation' in navigator)) return setStatus('unavailable');
    trackEvent('route_gps', 'request');
    setStatus('locating');
    // Navegadores embutidos (Instagram, WhatsApp) às vezes nunca respondem: aos 20 s a tela
    // oferece o outro caminho. Resposta que chegue depois ainda vale: a pessoa pode só ter
    // demorado a ler o pedido de permissão.
    const timer = setTimeout(() => setStatus((now) => (now === 'locating' ? 'unavailable' : now)), 20000);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        clearTimeout(timer);
        setStatus('routing');
        try {
          const response = await fetch('/api/rota', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ lat: roundCoord(coords.latitude), lng: roundCoord(coords.longitude) }),
          });
          if (!response.ok) throw new Error(String(response.status));
          trackEvent('route_gps', 'success');
          show('me', 'sua localização, arredondada', (await response.json()) as Route);
        } catch {
          trackEvent('route_gps', 'failed');
          setStatus('failed');
        }
      },
      (error) => {
        clearTimeout(timer);
        if (error.code === error.PERMISSION_DENIED) setDenied(true);
        trackEvent('route_gps', error.code === error.PERMISSION_DENIED ? 'denied' : 'unavailable');
        setStatus(error.code === error.PERMISSION_DENIED ? 'denied' : 'unavailable');
      },
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 600000 },
    );
  }

  async function pick(preset: Preset) {
    trackEvent('route_preset', preset.id);
    setStatus('routing');
    try {
      // As linhas das rotas prontas só são baixadas aqui, no clique.
      const file = (await import('@/data/routes.json')).default;
      const route = (file.routes as StoredRoute[]).find((r) => r.id === preset.id);
      if (!route) throw new Error(preset.id);
      show(preset.id, `${preset.name} (${preset.detail})`, route);
    } catch {
      setStatus('failed');
      if (!trip) reveal();
    }
  }

  const fallback = presets.length
    ? 'Escolha um ponto de partida na lista abaixo.'
    : 'Abra o caminho no Google Maps ou no Waze, logo abaixo.';
  const message = {
    idle: '',
    locating: 'Aguardando a sua localização…',
    routing: 'Calculando o caminho…',
    denied: `Sem a localização, tudo bem. ${fallback}`,
    unavailable: `A localização deste aparelho parece desligada ou não respondeu. ${fallback}`,
    failed: `Não deu para calcular o caminho agora. ${fallback}`,
  }[status];

  const row =
    'flex w-full items-center gap-3 py-3.5 text-left transition-colors hover:text-emph disabled:opacity-60 aria-pressed:text-emph';

  return (
    <div>
      <div
        ref={stage}
        tabIndex={-1}
        // scroll-mt: sem o Lenis (movimento reduzido) o scrollIntoView não pode pôr o palco atrás do cabeçalho fixo.
        // Sem mapa, o palco encolhe para o tamanho do aviso em vez de deixar um bloco vazio.
        className={`relative scroll-mt-22 overflow-hidden outline-none ${trip && mapFailed ? 'border-b border-rule' : 'h-[min(58svh,26rem)] lg:h-[30rem]'}`}
      >
        {!trip ? (
          <>
            {children}
            <div className="absolute inset-0 flex flex-col items-start justify-end gap-3 bg-linear-to-t from-night/90 via-night/35 to-transparent p-5 sm:p-7">
              {denied ? null : (
                // Ocupado, o botão diz o que está esperando. aria-disabled (e não disabled) para o
                // foco do teclado não se perder enquanto isso.
                <button
                  type="button"
                  onClick={busy ? undefined : locate}
                  aria-disabled={busy}
                  className={`${buttonVariants({ variant: 'cta', size: 'pill' })} [html:not(.js)_&]:hidden`}
                >
                  {busy ? <LoaderCircle className="motion-safe:animate-spin" aria-hidden /> : <LocateFixed aria-hidden />}
                  {busy ? message : 'Ver o caminho da minha casa'}
                </button>
              )}
              {/* O aviso aparece aqui, junto do botão que a pessoa tocou. Leitor de tela ouve a cópia do painel. */}
              {message && !busy ? (
                <p aria-hidden className="max-w-md rounded-lg bg-night/85 px-3.5 py-2.5 text-sm font-medium text-cream">
                  {message}
                </p>
              ) : null}
            </div>
          </>
        ) : mapFailed ? (
          <p role="status" className={stageNote}>
            O mapa em 3D não abriu neste aparelho. A distância, o tempo e os botões abaixo continuam valendo.
          </p>
        ) : (
          <MapBoundary onError={() => setMapFailed(true)}>
            <Suspense
              fallback={
                <p role="status" className={stageNote}>
                  Carregando o mapa…
                </p>
              }
            >
              <RouteFlight
                route={trip.route}
                place={place}
                destination={destination}
                label={`Mapa em 3D do caminho de carro até o ${place}. Partida: ${trip.from}.`}
              />
            </Suspense>
          </MapBoundary>
        )}
      </div>

      <div className="p-6 sm:p-8">
        <p className="text-sm font-semibold tracking-[0.14em] text-emph uppercase">De carro até o sítio</p>
        <div aria-live="polite">
          {trip ? (
            <>
              <h3 className="display-md mt-3">
                {formatKm(trip.route.distanceKm)}, cerca de {formatDuration(trip.route.minutes)}
              </h3>
              <p className="mt-2 text-on-ground-soft">
                Partida: {trip.from}. É uma estimativa de carro, sem trânsito.
              </p>
              {trip.route.gapMeters > GAP_WARNING_METERS ? (
                <p className="mt-3 border-l-2 border-emph pl-3">
                  O mapa só conhece a estrada até uns {Math.round(trip.route.gapMeters / 10) * 10} m do sítio. Para o
                  trecho final,{' '}
                  <a
                    href={links.whatsapp}
                    target="_blank"
                    rel="noopener"
                    data-track="whatsapp_click"
                    data-track-place="route_gap"
                    className="font-semibold underline"
                  >
                    peça a localização pelo WhatsApp
                  </a>
                  .
                </p>
              ) : null}
            </>
          ) : (
            <>
              <h3 className="display-md mt-3">Veja o caminho até o sítio, em 3D</h3>
              <p className="mt-2 text-on-ground-soft">
                Um voo pelo mapa, com o relevo da região, a distância e o tempo de carro.
              </p>
            </>
          )}
          {message ? (
            // Sem mapa aberto o aviso já está no palco: aqui fica só para o leitor de tela.
            <p className={trip ? 'mt-3 font-medium' : 'sr-only'} role={status === 'failed' ? 'alert' : undefined}>
              {message}
            </p>
          ) : null}
        </div>

        <p className="mt-3 text-sm text-on-ground-soft [html:not(.js)_&]:hidden">
          A sua localização só é pedida se você tocar no botão. Ela é arredondada, usada só para calcular o caminho e
          não fica guardada.{' '}
          <a href={links.privacy} className="underline">
            Privacidade
          </a>
        </p>

        {presets.length || offerHome ? (
          <>
            <p className="mt-7 text-sm font-semibold">{denied ? 'Pontos de partida' : 'Ou saindo de'}</p>
            <ul className="mt-2 divide-y divide-rule border-y border-rule">
              {offerHome ? (
                <li>
                  <button type="button" onClick={locate} disabled={busy} className={row}>
                    <LocateFixed className="size-4 shrink-0" aria-hidden />
                    <span className="font-semibold">Minha casa</span>
                    <span className="ml-auto text-sm text-on-ground-soft">usa a localização</span>
                  </button>
                </li>
              ) : null}
              {presets.map((preset) => (
                <li key={preset.id}>
                  <button
                    type="button"
                    onClick={() => pick(preset)}
                    disabled={busy}
                    aria-pressed={trip?.id === preset.id}
                    className={row}
                  >
                    <Play className="size-4 shrink-0" aria-hidden />
                    <span>
                      <span className="font-semibold">{preset.name}</span>{' '}
                      <span className="text-sm text-on-ground-soft">{preset.detail}</span>
                    </span>
                    <span className="ml-auto text-sm whitespace-nowrap tabular-nums">
                      {formatKm(preset.distanceKm)} · {formatDuration(preset.minutes)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : null}

        <p className="mt-7 text-sm text-on-ground-soft">
          Para dirigir, use o aplicativo: o mapa do site é só uma prévia.
        </p>
        <div className="mt-3 flex flex-wrap gap-3">
          <a
            href={links.maps}
            target="_blank"
            rel="noopener"
            data-track="maps_click"
            data-track-place="route_panel"
            className={buttonVariants({ variant: 'line', size: 'pill' })}
          >
            Abrir no Google Maps
            <ArrowUpRight data-arrow aria-hidden />
          </a>
          <a
            href={links.waze}
            target="_blank"
            rel="noopener"
            data-track="waze_click"
            data-track-place="route_panel"
            className={buttonVariants({ variant: 'line', size: 'pill' })}
          >
            Abrir no Waze
            <ArrowUpRight data-arrow aria-hidden />
          </a>
        </div>

        <p className="mt-7 text-xs leading-relaxed text-on-ground-soft [&_a]:underline">
          Rota:{' '}
          <a href="https://www.geoapify.com/" target="_blank" rel="noopener">
            Powered by Geoapify
          </a>
          . Mapa:{' '}
          <a href="https://openfreemap.org" target="_blank" rel="noopener">
            OpenFreeMap
          </a>
          ,{' '}
          <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">
            © OpenMapTiles
          </a>
          , dados do{' '}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">
            © OpenStreetMap
          </a>
          . Relevo:{' '}
          <a href="https://mapterhorn.com/attribution" target="_blank" rel="noopener">
            © Mapterhorn
          </a>
          .
        </p>
      </div>
    </div>
  );
}
