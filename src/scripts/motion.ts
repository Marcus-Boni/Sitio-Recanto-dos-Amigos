// Base de movimento do site: GSAP + Lenis, uma instância só para a página toda.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger, SplitText, DrawSVGPlugin);
gsap.defaults({ ease: 'expo.out', duration: 1 });

/** Quem pediu menos movimento recebe a página estática, sem Lenis nem sequências presas. */
export const MOTION = '(prefers-reduced-motion: no-preference)';
/** Telas mais baixas que isto (celular deitado, celular pequeno) não comportam painéis de 100svh. */
export const MIN_PANEL_HEIGHT = 620;
export const TALL = `(min-height: ${MIN_PANEL_HEIGHT}px)`;
export const mm = gsap.matchMedia();

/**
 * Altura de 100svh em px. Diferente de `innerHeight` e de `(min-height)`, não muda quando a
 * barra de endereço do celular recolhe durante a rolagem; é a altura real dos painéis presos.
 */
export const smallViewportHeight = () => {
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;top:0;height:100svh;visibility:hidden;pointer-events:none';
  document.body.append(probe);
  const height = probe.offsetHeight;
  probe.remove();
  return height || window.innerHeight;
};

mm.add(MOTION, () => {
  const lenis = new Lenis({ autoRaf: false, anchors: true });
  window.lenis = lenis;
  lenis.on('scroll', ScrollTrigger.update);
  const raf = (time: number) => lenis.raf(time * 1000);
  gsap.ticker.add(raf);
  gsap.ticker.lagSmoothing(0);

  // Sheet e Dialog (Radix) travam o body; o Lenis precisa parar junto.
  const lock = new MutationObserver(() =>
    document.body.hasAttribute('data-scroll-locked') ? lenis.stop() : lenis.start(),
  );
  lock.observe(document.body, { attributes: true, attributeFilter: ['data-scroll-locked'] });

  // Títulos: as linhas sobem por trás de uma máscara.
  gsap.utils.toArray<HTMLElement>('[data-lines]').forEach((el) => {
    SplitText.create(el, {
      type: 'lines',
      mask: 'lines',
      autoSplit: true,
      onSplit: (self) =>
        gsap.from(self.lines, {
          yPercent: 108,
          duration: 1.15,
          stagger: 0.09,
          scrollTrigger: { trigger: el, start: 'top 84%' },
        }),
    });
  });

  // Texto de apoio: sobe pouco e aparece. `opacity`, e não `autoAlpha`: com visibility:hidden os
  // links ainda não revelados (mapa, contatos) seriam pulados na navegação por Tab.
  gsap.utils.toArray<HTMLElement>('[data-rise]').forEach((el) => {
    gsap.from(el, {
      y: 26,
      opacity: 0,
      duration: 0.9,
      delay: Number(el.dataset.rise) || 0,
      scrollTrigger: { trigger: el, start: 'top 88%' },
    });
  });

  return () => {
    lock.disconnect();
    gsap.ticker.remove(raf);
    lenis.destroy();
    window.lenis = undefined;
  };
});

// Fontes e imagens mudam a altura da página depois do primeiro cálculo.
document.fonts.ready.then(() => ScrollTrigger.refresh());
window.addEventListener('load', () => ScrollTrigger.refresh());

export { gsap, ScrollTrigger, SplitText };
