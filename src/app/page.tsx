import dynamic from 'next/dynamic';

// Critical components loaded immediately (above the fold)
import AboutSection from '@/components/AboutSection';
import Header from '@/components/Header';
import HeroSection from '@/components/HeroSection';

// Loading component for better UX
const LoadingSection = ({ className = '' }: { className?: string }) => (
  <div
    className={`min-h-[400px] flex items-center justify-center bg-gray-50 dark:bg-gray-800 transition-colors duration-300 ${className}`}
  >
    <div className="flex flex-col items-center gap-4">
      <div className="w-8 h-8 border-4 border-green-600 border-t-transparent rounded-full animate-spin" />
      <p className="text-gray-600 dark:text-gray-300">Carregando...</p>
    </div>
  </div>
);

// Lazy-loaded components with SSR enabled for SEO
const AccommodationsSection = dynamic(
  () => import('@/components/AccommodationsSection'),
  { loading: () => <LoadingSection /> }
);

const NatureActivitiesSection = dynamic(
  () => import('@/components/NatureActivitiesSection'),
  {
    loading: () => (
      <LoadingSection className="bg-green-50 dark:bg-green-900/20" />
    ),
  }
);

const GallerySection = dynamic(() => import('@/components/GallerySection'), {
  loading: () => <LoadingSection />,
});

const TestimonialsSection = dynamic(
  () => import('@/components/TestimonialsSection'),
  {
    loading: () => (
      <LoadingSection className="bg-blue-50 dark:bg-blue-900/20" />
    ),
  }
);

const LocationContactSection = dynamic(
  () => import('@/components/LocationContactSection'),
  { loading: () => <LoadingSection /> }
);

const Footer = dynamic(() => import('@/components/Footer'), {
  loading: () => (
    <div className="min-h-96 bg-green-900 dark:bg-green-950" />
  ),
});

export default function Home() {
  return (
    <div className="min-h-screen bg-white dark:bg-gray-900 transition-colors duration-300">
      <Header />
      <main className="relative">
        <section id="home">
          <HeroSection />
        </section>
        <section id="about">
          <AboutSection />
        </section>
        <section id="structure">
          <AccommodationsSection />
        </section>
        <section id="activities">
          <NatureActivitiesSection />
        </section>
        <section id="gallery">
          <GallerySection />
        </section>
        <section id="testimonials">
          <TestimonialsSection />
        </section>
        <section id="contact">
          <LocationContactSection />
        </section>
      </main>
      <Footer />
    </div>
  );
}
