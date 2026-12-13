import { useState, type MouseEvent } from 'react';
import { Menu, MessageCircle } from 'lucide-react';
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { buttonVariants } from '@/components/ui/button';
import { nav, site } from '@/data/site';

export default function MobileNav() {
  const [open, setOpen] = useState(false);

  const go = (href: string) => (event: MouseEvent) => {
    event.preventDefault();
    setOpen(false);
    // Espera o Sheet fechar e devolver a rolagem antes de ir até a seção.
    window.setTimeout(() => {
      if (window.lenis) window.lenis.scrollTo(href);
      else document.querySelector(href)?.scrollIntoView();
    }, 350);
  };

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        className="grid size-11 place-items-center rounded-full text-ink transition-colors hover:bg-sand lg:hidden"
        aria-label="Abrir menu"
      >
        <Menu className="size-5" aria-hidden="true" />
      </SheetTrigger>
      <SheetContent
        side="right"
        data-ground="day"
        data-lenis-prevent
        className="w-[min(88vw,24rem)] gap-0 overscroll-contain border-none p-7 pt-20 sm:max-w-none"
      >
        <SheetTitle className="sr-only">Menu</SheetTitle>
        <SheetDescription className="sr-only">Seções do site e contato</SheetDescription>
        <nav aria-label="Seções">
          <ul>
            {nav.map((item) => (
              <li key={item.href} className="border-b border-rule">
                <a href={item.href} onClick={go(item.href)} className="block py-4 font-display text-[1.75rem] leading-tight">
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-auto grid gap-4 pt-10">
          <a
            href={site.whatsapp}
            target="_blank"
            rel="noopener"
            data-track="whatsapp_click"
            data-track-place="mobile_nav"
            className={buttonVariants({ variant: 'cta', size: 'xl' })}
          >
            <MessageCircle aria-hidden="true" />
            Consultar datas
          </a>
          <a
            href={site.phoneHref}
            data-track="phone_click"
            data-track-place="mobile_nav"
            className="text-center text-base font-medium text-on-ground-soft"
          >
            {site.phone}
          </a>
        </div>
      </SheetContent>
    </Sheet>
  );
}
