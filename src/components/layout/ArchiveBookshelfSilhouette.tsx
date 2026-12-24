'use client';

import { useRef } from 'react';
import { gsap, useGSAP, MOTION_QUERY } from '@/src/lib/gsap';

type ArchiveBookshelfSilhouetteProps = {
  variant?: 'anchored' | 'fixed';
};

/**
 * Two-layer bookshelf silhouette evoking an archival reading room.
 * Use `variant="anchored"` above the footer on the landing page so it
 * never overlaps scrolling content; defaults to `"fixed"` for legacy pages.
 */
export default function ArchiveBookshelfSilhouette({
  variant = 'fixed',
}: ArchiveBookshelfSilhouetteProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (variant !== 'anchored' || !containerRef.current) return;

      const mm = gsap.matchMedia();

      mm.add(MOTION_QUERY, () => {
        gsap.from('[data-shelf-back]', {
          y: 18,
          ease: 'none',
          scrollTrigger: {
            trigger: containerRef.current,
            start: 'top bottom',
            end: 'bottom bottom',
            scrub: 0.4,
          },
        });

        gsap.from('[data-shelf-front]', {
          y: 9,
          ease: 'none',
          scrollTrigger: {
            trigger: containerRef.current,
            start: 'top bottom',
            end: 'bottom bottom',
            scrub: 0.4,
          },
        });
      });
    },
    { scope: containerRef, dependencies: [variant] }
  );

  if (variant === 'anchored') {
    return (
      <div
        ref={containerRef}
        aria-hidden="true"
        className="relative w-full h-24 sm:h-32 overflow-hidden pointer-events-none select-none bg-background"
      >
        <svg
          viewBox="0 0 1200 160"
          preserveAspectRatio="none"
          className="absolute inset-0 w-full h-full"
        >
          {/* Back row — distant folios */}
          <path
            data-shelf-back
            d="M0,160 L0,62 L24,62 L24,74 L60,74 L60,44 L96,44 L96,82 L128,82 L128,64 L168,64 L168,54 L204,54 L204,88 L236,88 L236,48 L278,48 L278,66 L336,66 L336,80 L376,80 L376,54 L424,54 L424,72 L468,72 L468,42 L516,42 L516,84 L556,84 L556,52 L598,52 L598,68 L646,68 L646,54 L696,54 L696,86 L736,86 L736,58 L788,58 L788,74 L836,74 L836,46 L888,46 L888,80 L928,80 L928,54 L978,54 L978,70 L1026,70 L1026,84 L1076,84 L1076,56 L1126,56 L1126,74 L1200,74 L1200,160 Z"
            className="fill-foreground/[0.04]"
          />

          {/* Front row — denser volumes and leaning books */}
          <path
            data-shelf-front
            d="M0,160 L0,104 L34,104 L34,116 L84,116 L84,96 L134,96 L134,124 L174,124 L174,106 L204,106 L246,92 L262,120 L282,120 L282,108 L330,108 L330,118 L382,118 L382,104 L426,104 L426,88 L474,88 L474,122 L526,122 L526,96 L576,96 L576,112 L618,112 L618,100 L668,100 L668,124 L708,124 L708,102 L752,88 L768,118 L800,118 L800,106 L848,106 L848,116 L900,116 L900,96 L956,96 L956,110 L1006,110 L1006,94 L1056,94 L1056,120 L1106,120 L1106,104 L1148,104 L1200,112 L1200,160 Z"
            className="fill-foreground/[0.07]"
          />

          {/* Crisp shelf hairline */}
          <rect
            x="0"
            y="148"
            width="1200"
            height="1"
            className="fill-border"
          />
          <rect
            x="0"
            y="149"
            width="1200"
            height="11"
            className="fill-foreground/[0.06]"
          />
        </svg>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className="fixed left-0 right-0 bottom-0 pointer-events-none z-10 select-none transition-opacity duration-700 transform-gpu translate-z-0"
      style={{ height: '22vh' }}
    >
      <svg
        viewBox="0 0 1200 300"
        preserveAspectRatio="none"
        className="absolute inset-0 w-full h-full"
      >
        {/* Back layer */}
        <path
          d="M0,300 L0,130 L25,130 L25,145 L65,145 L65,105 L105,105 L105,155 L135,155 L135,135 L175,135 L175,125 L205,125 L205,165 L235,165 L235,110 L275,110 L275,130 L335,130 L335,150 L375,150 L375,120 L425,120 L425,140 L465,140 L465,100 L515,100 L515,155 L555,155 L555,115 L595,115 L595,135 L645,135 L645,120 L695,120 L695,160 L735,160 L735,125 L785,125 L785,140 L835,140 L835,105 L885,105 L885,150 L925,150 L925,115 L975,115 L975,135 L1025,135 L1025,155 L1075,155 L1075,120 L1125,120 L1125,145 L1200,145 L1200,300 Z"
          className="fill-ink-light/10"
        />

        {/* Front layer */}
        <path
          d="M0,300 L0,185 L35,185 L35,200 L85,200 L85,175 L135,175 L135,215 L175,215 L175,190 L200,190 L245,170 L260,210 L275,210 L275,195 L325,195 L325,205 L375,205 L375,215 L325,215 L325,225 L385,225 L385,190 L425,190 L425,165 L475,165 L475,210 L525,210 L525,175 L575,175 L575,195 L615,195 L615,180 L665,180 L665,215 L705,215 L705,185 L750,165 L765,205 L795,205 L795,190 L845,190 L845,200 L895,200 L895,210 L845,210 L845,220 L905,220 L905,180 L955,180 L955,195 L1005,195 L1005,175 L1055,175 L1055,210 L1105,210 L1105,185 L1145,185 L1200,195 L1200,300 Z"
          className="fill-ink/15"
        />

        {/* Shelf base */}
        <rect x="0" y="275" width="1200" height="12" className="fill-ink/20" />
        <rect x="0" y="287" width="1200" height="13" className="fill-ink/15" />
      </svg>

      <div className="absolute inset-x-0 bottom-0 h-8 bg-gradient-to-t from-background to-transparent" />
    </div>
  );
}
