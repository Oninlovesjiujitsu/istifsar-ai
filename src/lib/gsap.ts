'use client';

import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { Flip } from 'gsap/Flip';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';

if (typeof window !== 'undefined') {
  gsap.registerPlugin(useGSAP, ScrollTrigger, SplitText, Flip, DrawSVGPlugin);
}

export const GSAP_EASE = 'power3.out';

export const GSAP_DURATION = {
  fast: 0.18,
  base: 0.35,
  reveal: 0.5,
} as const;

export const MOTION_QUERY = '(prefers-reduced-motion: no-preference)';

/**
 * Returns the inner scrollable container used by ArchiveLayout (SidebarShell)
 * so ScrollTrigger tracks scroll inside the pane rather than window.
 */
export function getArchiveScroller(): Element | undefined {
  if (typeof document === 'undefined') return undefined;
  return document.querySelector('[data-archive-scroller="true"]') ?? undefined;
}

/**
 * Splits a section heading into masked lines after custom web fonts load
 * and reveals each line once as it scrolls into view.
 */
export function createScrollMaskedHeading(
  headingEl: HTMLElement | null,
  triggerEl?: Element | null,
  scroller?: Element | string | null
): () => void {
  if (!headingEl || typeof window === 'undefined') {
    return () => {};
  }

  let cancelled = false;
  let split: SplitText | undefined;

  document.fonts.ready.then(() => {
    if (cancelled || !headingEl) return;

    split = SplitText.create(headingEl, {
      type: 'lines',
      mask: 'lines',
      linesClass: 'pb-1 -mb-1',
      autoSplit: true,
      onSplit(self) {
        return gsap.from(self.lines, {
          yPercent: 105,
          opacity: 0,
          duration: GSAP_DURATION.reveal,
          stagger: 0.06,
          ease: GSAP_EASE,
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: triggerEl ?? headingEl,
            scroller: scroller ?? undefined,
            start: 'top 82%',
            once: true,
          },
        });
      },
    });
  });

  return () => {
    cancelled = true;
    split?.revert();
  };
}

export { gsap, useGSAP, ScrollTrigger, SplitText, Flip, DrawSVGPlugin };
