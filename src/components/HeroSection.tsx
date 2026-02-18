'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { ChevronRight, Play } from 'lucide-react';
import Image, { StaticImageData } from 'next/image';
import React, { useState, useEffect, useCallback, useRef } from 'react';

import RocaImage1 from '../assets/images/Roca1.webp';
import RocaImage2 from '../assets/images/Roca2.webp';
import RocaImage3 from '../assets/images/Roca3.webp';
import RocaImage4 from '../assets/images/Roca4.webp';
import { siteInfo } from '../data/siteData';

interface SlideData {
  src: StaticImageData;
  alt: string;
}

const slides: SlideData[] = [
  { src: RocaImage1, alt: 'Vista panorâmica do Sítio Recanto dos Amigos' },
  { src: RocaImage2, alt: 'Área verde e natureza exuberante do sítio' },
  { src: RocaImage3, alt: 'Espaço de lazer e convivência ao ar livre' },
  { src: RocaImage4, alt: 'Paisagem natural e tranquilidade do recanto' },
];

const SLIDE_DURATION = 7000; // 7 seconds per slide

const HeroSection: React.FC = () => {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const progressRef = useRef<HTMLDivElement>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const touchStartRef = useRef<number>(0);

  const nextSlide = useCallback(() => {
    setCurrentSlide((prev) => (prev + 1) % slides.length);
  }, []);

  const goToSlide = useCallback((index: number) => {
    setCurrentSlide(index);
  }, []);

  // Auto-advance with pause support
  useEffect(() => {
    if (isPaused) {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
      return;
    }

    intervalRef.current = setInterval(nextSlide, SLIDE_DURATION);
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [isPaused, nextSlide, currentSlide]);

  // Touch/swipe support
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if (e.touches[0]) {
      touchStartRef.current = e.touches[0].clientX;
    }
  }, []);

  const handleTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      const touch = e.changedTouches[0];
      if (!touch) {
        return;
      }
      const touchEnd = touch.clientX;
      const diff = touchStartRef.current - touchEnd;

      if (Math.abs(diff) > 50) {
        if (diff > 0) {
          // Swipe left → next
          setCurrentSlide((prev) => (prev + 1) % slides.length);
        } else {
          // Swipe right → prev
          setCurrentSlide(
            (prev) => (prev - 1 + slides.length) % slides.length
          );
        }
      }
    },
    []
  );

  const scrollToSection = useCallback((sectionId: string) => {
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

  return (
    <div
      className="relative h-screen min-h-[600px] max-h-[1200px] overflow-hidden"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Background slides with Ken Burns effect */}
      <AnimatePresence mode="sync">
        <motion.div
          key={currentSlide}
          initial={{ opacity: 0, scale: 1.1 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{
            opacity: { duration: 1.5, ease: 'easeInOut' },
            scale: {
              duration: SLIDE_DURATION / 1000 + 1.5,
              ease: 'linear',
            },
          }}
          className="absolute inset-0"
        >
          {slides[currentSlide] && (
            <Image
              src={slides[currentSlide].src}
              alt={slides[currentSlide].alt}
              fill
              priority={currentSlide === 0}
              className="object-cover"
              sizes="100vw"
              quality={85}
            />
          )}
        </motion.div>
      </AnimatePresence>

      {/* Gradient overlays */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-black/30 to-black/60 z-10" />
      <div className="absolute inset-0 bg-gradient-to-r from-black/30 to-transparent z-10" />

      {/* Content */}
      <div className="relative z-20 h-full flex items-center">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            {/* Badge */}
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.3 }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-green-600/20 border border-green-400/30 backdrop-blur-sm mb-6"
            >
              <div className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
              <span className="text-green-200 text-sm font-medium">
                Seu refúgio na natureza
              </span>
            </motion.div>

            {/* Title */}
            <motion.h1
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.5 }}
              className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold text-white leading-tight mb-6"
            >
              {siteInfo.name.split(' ').slice(0, -1).join(' ')}{' '}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-green-300 to-emerald-400">
                {siteInfo.name.split(' ').slice(-1)}
              </span>
            </motion.h1>

            {/* Description */}
            <motion.p
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.7 }}
              className="text-lg sm:text-xl text-gray-200 mb-8 max-w-2xl leading-relaxed"
            >
              {siteInfo.description}
            </motion.p>

            {/* CTA Buttons */}
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.9 }}
              className="flex flex-col sm:flex-row gap-4"
            >
              <button
                onClick={() => scrollToSection('contact')}
                className="group flex items-center justify-center gap-2 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white px-8 py-4 rounded-full font-semibold text-lg shadow-lg shadow-green-500/25 hover:shadow-xl hover:shadow-green-500/30 transition-all duration-300"
              >
                <Play className="w-5 h-5" />
                Reservar Agora
                <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </button>
              <button
                onClick={() => scrollToSection('about')}
                className="flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 border border-white/30 text-white px-8 py-4 rounded-full font-semibold text-lg backdrop-blur-sm transition-all duration-300"
              >
                Conhecer o Sítio
              </button>
            </motion.div>
          </div>
        </div>
      </div>

      {/* Progress bar indicators */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-30 flex items-center gap-3">
        {slides.map((slide, index) => (
          <button
            key={index}
            onClick={() => goToSlide(index)}
            aria-label={`Ir para slide ${index + 1}: ${slide.alt}`}
            className="group relative"
          >
            <div
              className={`h-1 rounded-full transition-all duration-300 ${
                index === currentSlide
                  ? 'w-12 bg-white/30'
                  : 'w-6 bg-white/20 hover:bg-white/40'
              }`}
            >
              {index === currentSlide && (
                <motion.div
                  ref={index === currentSlide ? progressRef : undefined}
                  className="h-full rounded-full bg-white"
                  initial={{ width: '0%' }}
                  animate={{ width: isPaused ? undefined : '100%' }}
                  transition={{
                    duration: SLIDE_DURATION / 1000,
                    ease: 'linear',
                  }}
                  key={`progress-${currentSlide}`}
                />
              )}
            </div>
          </button>
        ))}
      </div>

      {/* Scroll indicator */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 2, duration: 1 }}
        className="absolute bottom-20 left-1/2 -translate-x-1/2 z-30"
      >
        <motion.div
          animate={{ y: [0, 8, 0] }}
          transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
          className="w-6 h-10 rounded-full border-2 border-white/40 flex items-start justify-center pt-2"
        >
          <motion.div className="w-1.5 h-1.5 rounded-full bg-white/60" />
        </motion.div>
      </motion.div>
    </div>
  );
};

export default HeroSection;
