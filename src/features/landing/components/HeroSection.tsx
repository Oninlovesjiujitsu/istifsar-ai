'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { gsap, useGSAP, SplitText, GSAP_EASE, GSAP_DURATION, MOTION_QUERY } from '@/src/lib/gsap';
import HeroDemoPreview from './HeroDemoPreview';

export default function HeroSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const headlineRef = useRef<HTMLHeadingElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add(MOTION_QUERY, () => {
        let split: SplitText | undefined;
        let cancelled = false;

        document.fonts.ready.then(() => {
          if (cancelled || !headlineRef.current) return;

          split = SplitText.create(headlineRef.current, {
            type: 'lines',
            mask: 'lines',
            linesClass: 'pb-1 -mb-1',
            autoSplit: true,
            onSplit(self) {
              return gsap.from(self.lines, {
                yPercent: 100,
                opacity: 0,
                duration: GSAP_DURATION.reveal,
                stagger: 0.06,
                ease: GSAP_EASE,
                clearProps: 'transform,opacity',
              });
            },
          });
        });

        gsap.from('[data-hero-enter]', {
          y: 10,
          opacity: 0,
          duration: 0.45,
          stagger: 0.06,
          delay: 0.12,
          ease: GSAP_EASE,
          clearProps: 'transform,opacity',
        });

        return () => {
          cancelled = true;
          split?.revert();
        };
      });
    },
    { scope: sectionRef }
  );

  return (
    <section
      id="hero"
      ref={sectionRef}
      className="relative pt-28 sm:pt-36 pb-16 sm:pb-24 px-6 bg-background"
    >
      <div className="max-w-5xl mx-auto">
        {/* Monograph Header */}
        <div className="max-w-3xl">
          <p
            data-hero-enter
            className="text-xs font-mono text-muted-foreground mb-5"
          >
            Philippine historiography · Graph-grounded retrieval
          </p>

          <h1
            ref={headlineRef}
            className="font-heading font-normal text-4xl sm:text-5xl lg:text-[60px] leading-[1.06] tracking-[-0.02em] text-foreground"
          >
            Historical inquiry anchored in verified scholarship
          </h1>

          <p
            data-hero-enter
            className="mt-5 font-sans text-base sm:text-lg text-muted-foreground leading-relaxed max-w-[36rem]"
          >
            Istifsar traverses published historian works, maps competing archival claims, and cites every answer to the page.
          </p>

          <div data-hero-enter className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/explore"
              className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-primary text-primary-foreground text-sm font-sans font-medium hover:bg-foreground transition-colors duration-150 active:scale-[0.98]"
            >
              <span>Explore archives</span>
              <HugeiconsIcon icon={ArrowRight01Icon} size={16} />
            </Link>

            <Link
              href="/signup"
              className="inline-flex items-center justify-center h-11 px-5 rounded-lg bg-card border border-border text-foreground text-sm font-sans font-medium hover:border-foreground/40 transition-colors duration-150 active:scale-[0.98]"
            >
              Join as historian
            </Link>
          </div>
        </div>

        {/* Interactive Archival Inquiry Sheet */}
        <div data-hero-enter className="mt-12 sm:mt-16">
          <HeroDemoPreview />
        </div>
      </div>
    </section>
  );
}
