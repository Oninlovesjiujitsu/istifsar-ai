'use client';

import { useRef } from 'react';
import { gsap, useGSAP, MOTION_QUERY } from '@/src/lib/gsap';

/**
 * Full-bleed 3.07:1 panoramic sepia pen-and-ink tailpiece engraving of a
 * heritage archival courtyard and scriptorium, rendered below the copyright
 * bar in `LandingFooter`. On wide viewports (`>= 1440px`) where `max-w-6xl`
 * leaves open side gutters, negative top margins let the outer left cypress
 * and right tree canopy rise alongside the copyright bar without touching text.
 */
export default function ArchiveBookshelfSilhouette() {
  const containerRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (!containerRef.current) return;
      const triggerEl =
        containerRef.current.closest('footer') ?? containerRef.current;
      const mm = gsap.matchMedia();

      mm.add(MOTION_QUERY, () => {
        gsap.from('[data-footer-engraving]', {
          y: 12,
          ease: 'none',
          scrollTrigger: {
            trigger: triggerEl,
            start: 'top bottom',
            end: 'bottom bottom',
            scrub: 0.4,
          },
        });
      });
    },
    { scope: containerRef }
  );

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none select-none relative z-0 w-full overflow-hidden min-[1440px]:-mt-14 2xl:-mt-28 min-[1720px]:-mt-40"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        data-footer-engraving
        src="/footer-scriptorium.webp?v=3"
        alt=""
        width={1344}
        height={438}
        loading="lazy"
        decoding="async"
        className="w-full min-h-44 sm:min-h-0 sm:h-auto block object-cover object-bottom dark:invert dark:opacity-25"
      />
    </div>
  );
}
