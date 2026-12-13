import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { trackEvent } from '@/scripts/analytics';

export interface LightboxItem {
  src: string;
  width: number;
  height: number;
  alt: string;
}

const round = 'grid size-11 place-items-center rounded-full border border-on-ground/30 transition-colors hover:bg-on-ground hover:text-ground';

/** Abre a foto clicada na grade (botões com data-gallery-item) em tela cheia. */
export default function Lightbox({ items }: { items: LightboxItem[] }) {
  const [index, setIndex] = useState<number | null>(null);
  const [direction, setDirection] = useState(1);
  const opener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const trigger = (event.target as Element).closest<HTMLElement>('[data-gallery-item]');
      if (!trigger) return;
      opener.current = trigger;
      setDirection(1);
      const photoIndex = Number(trigger.dataset.galleryItem);
      setIndex(photoIndex);
      if (Number.isFinite(photoIndex)) trackEvent('gallery_open', String(photoIndex + 1));
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  const step = useCallback(
    (by: number) => {
      setDirection(by);
      setIndex((current) => (current === null ? current : (current + by + items.length) % items.length));
    },
    [items.length],
  );

  useEffect(() => {
    if (index === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') step(1);
      if (event.key === 'ArrowLeft') step(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, step]);

  const item = index === null ? null : items[index];

  return (
    <Dialog open={index !== null} onOpenChange={(open) => !open && setIndex(null)}>
      <DialogContent
        showCloseButton={false}
        data-ground="night"
        data-lenis-prevent
        // Sem DialogTrigger, o foco precisa voltar à foto que abriu a galeria.
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          opener.current?.focus();
        }}
        className="top-0 left-0 grid h-dvh w-screen overscroll-contain max-w-none translate-x-0 translate-y-0 grid-rows-[auto_minmax(0,1fr)_auto] gap-0 rounded-none p-0 ring-0 sm:max-w-none"
      >
        <DialogTitle className="sr-only">Galeria de fotos do sítio</DialogTitle>
        <DialogDescription className="sr-only">{item?.alt}</DialogDescription>

        <div className="flex items-center justify-between px-4 py-3 sm:px-6">
          <p className="text-[0.9375rem] font-semibold tabular-nums" aria-live="polite">
            {index !== null && `${index + 1} / ${items.length}`}
          </p>
          <DialogClose className={round} aria-label="Fechar galeria">
            <X className="size-5" aria-hidden="true" />
          </DialogClose>
        </div>

        <div className="relative min-h-0 overflow-hidden">
          <AnimatePresence initial={false} custom={direction}>
            {item && (
              <motion.img
                key={item.src}
                src={item.src}
                alt={item.alt}
                width={item.width}
                height={item.height}
                custom={direction}
                variants={{
                  enter: (dir: number) => ({ x: dir * 70, opacity: 0, scale: 0.97 }),
                  center: { x: 0, opacity: 1, scale: 1 },
                  exit: (dir: number) => ({ x: dir * -70, opacity: 0, scale: 0.97 }),
                }}
                initial="enter"
                animate="center"
                exit="exit"
                transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.45}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -70) step(1);
                  else if (info.offset.x > 70) step(-1);
                }}
                // Absoluta: max-h/max-w resolvem contra a área definida, não contra uma trilha auto que cresce com a foto.
                className="absolute inset-y-0 inset-x-4 m-auto h-auto max-h-full w-auto max-w-[calc(100%-2rem)] cursor-grab rounded-[10px] active:cursor-grabbing sm:inset-x-16 sm:max-w-[calc(100%-8rem)]"
                draggable={false}
              />
            )}
          </AnimatePresence>
        </div>

        <div className="flex items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <p className="text-[0.9375rem] text-on-ground-soft text-pretty">{item?.alt}</p>
          <div className="flex shrink-0 gap-2">
            <button type="button" className={round} onClick={() => step(-1)} aria-label="Foto anterior">
              <ChevronLeft className="size-5" aria-hidden="true" />
            </button>
            <button type="button" className={round} onClick={() => step(1)} aria-label="Próxima foto">
              <ChevronRight className="size-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
