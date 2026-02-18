---
trigger: always_on
---

# AI Agent Rules - Sitio Recanto dos Amigos

## 1. Project Context
**Project**: Sítio Recanto dos Amigos - Landing Page  
**URL**: [https://sitio-recanto-dos-amigos.vercel.app/](https://sitio-recanto-dos-amigos.vercel.app/)  
**Description**: A premium nature retreat website showcasing accommodations (chalet), pool, barbecue area, and nature activities.  
**Goals**: Convert visitors into bookings, perform well on SEO, provide a premium/nature aesthetic, and ensure high accessibility and performance.

## 2. Technology Stack & Preferences
- **Framework**: Next.js 15+ (App Router)
- **Language**: TypeScript (`strict: true`)
- **Styling**: Tailwind CSS v4 (Inline theme in `globals.css`)
- **Icons**: Lucide React (Preferred)
- **Animation**: Framer Motion (Use `AnimatePresence`, `motion.div`)
- **Forms**: React Hook Form (RHF) + Zod (Validation)
- **Deployment**: Vercel

## 3. Development Guidelines

### 3.1. Architectural Pattern
- **App Router Strategy**: strict usage of `src/app/` for routes.
- **Server Components (RSC)**: By default, all components should be Server Components.
  - **Exception**: Use `'use client'` ONLY for interactive components (hooks, event listeners).
  - **Optimization**: Push client logic down the component tree (Leaf components).
- **Directory Structure**:
  - `src/app`: Routes and page layouts.
  - `src/components`: Reusable UI components (PascalCase).
  - `src/hooks`: Custom React hooks.
  - `src/lib`: Utilities, helpers, and constants.
  - `src/styles`: Extra CSS if needed (prefer Tailwind classes).

### 3.2. Coding Standards
- **Naming**: 
  - Components: `PascalCase.tsx`
  - Utilities/Hooks: `camelCase.ts`
  - Props Interfaces: `interface [ComponentName]Props { ... }`
- **Typing**: No `any`. Use strict strict types. Use `React.FC` or explicit return types for components.
- **Exports**: Use `export default` for Pages/Layouts. Use named exports `export const Component = ...` for reusable components (optional, but consistency matters). *Current codebase seems to use default exports for components too, follow project pattern.*

### 3.3. Performance Best Practices
- **Images**: MUST use `next/image` (`<Image />`) with `alt`, `width`, `height` (or `fill`), and `sizes` (for responsive images).
- **Fonts**: Use `next/font` with `swap` display strategy.
- **Lazy Loading**: Use `next/dynamic` for heavy components below the fold, but **AVOID** `ssr: false` for content-heavy sections (SEO risk). Only disable SSR for components using `window`/`document` directly or client-specific libraries without SSR support.
- **Vercel Optimization**: Utilize `ImageResponse` for Open Graph images.

## 4. Design, UX/UI & Aesthetics
**Theme**: Nature, Openness, Premium, Comfort.
- **Colors**:
  - Primary: Greens (Emerald/Green 600-800) for nature connection.
  - Secondary: Blues (Sky/Blue 500-700) for pool/sky.
  - Backgrounds: Clean White/Cream for Light Mode; Deep Gray/Green-Black for Dark Mode.
- **Typography**: Clean sans-serif (Inter/Geist) for readability.
- **Layout**:
  - **Mobile-First**: Write styles for mobile first, then `md:`, `lg:` breakpoints.
  - **Spacing**: Generous padding/margin to reflect "open space" of the Sítio.
- **Framer Motion**:
  - Use subtle fade-ins (`initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}`) for sections.
  - Avoid layout shifts.
  - Respect `prefers-reduced-motion`.

## 5. SEO & Accessibility (A11y)
- **Metadata**:
  - Every page (`page.tsx`) MUST export `metadata: Metadata`.
  - Include `title`, `description`, `openGraph`, `twitter` cards.
  - Use `canonical` URLs.
- **Semantic HTML**: Use `<main>`, `<section>`, `<article>`, `<header>`, `<footer>`, `<nav>`.
- **Headings**: Only ONE `<h1>` per page. Logical hierarchy (`h2` -> `h3`).
- **Interactive Elements**:
  - Buttons must have `aria-label` if text isn't descriptive.
  - Images must have meaningful `alt` text.
  - Color contrast must meet WCAG AA standards (check green text on white backgrounds).

## 6. Security & Best Practices
- **Input Validation**: Use Zod schema for all form inputs (Contact forms).
- **Environment Variables**: Use `process.env.NEXT_PUBLIC_` only for public keys.
- **Content Security**: Avoid `dangerouslySetInnerHTML`.

## 7. Workspace Specifics (@codeContext)
- **File updates**: When updating `globals.css`, preserve the Tailwind v4 `@theme` block.
- **Components**: Check `src/components` before creating new ones to avoid duplicates.
- **Dark Mode**: Support `dark:` variants for ALL UI components.

## 8. Example Component Structure

```tsx
'use client'; // Only if needed

import { motion } from 'framer-motion';
import Image from 'next/image';
import { Leaf } from 'lucide-react';

interface FeatureCardProps {
  title: string;
  description: string;
  imageSrc: string;
}

export default function FeatureCard({ title, description, imageSrc }: FeatureCardProps) {
  return (
    <motion.div 
      className="group relative overflow-hidden rounded-2xl bg-white dark:bg-gray-800 shadow-lg hover:shadow-xl transition-shadow"
      whileHover={{ y: -5 }}
    >
      <div className="relative h-64 w-full">
        <Image 
          src={imageSrc} 
          alt={title} 
          fill 
          className="object-cover transition-transform duration-500 group-hover:scale-110"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent" />
      </div>
      <div className="p-6 relative">
        <div className="flex items-center gap-2 mb-2 text-green-600 dark:text-green-400">
          <Leaf className="w-5 h-5" />
          <h3 className="text-xl font-bold">{title}</h3>
        </div>
        <p className="text-gray-600 dark:text-gray-300">{description}</p>
      </div>
    </motion.div>
  );
}
```
