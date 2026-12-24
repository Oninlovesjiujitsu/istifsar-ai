'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import {
  gsap,
  useGSAP,
  SplitText,
  GSAP_EASE,
  GSAP_DURATION,
  MOTION_QUERY,
} from '@/src/lib/gsap';
import HeroDemoPreview from './HeroDemoPreview';

export default function HeroSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const headlineRef = useRef<HTMLHeadingElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add(MOTION_QUERY, () => {
        let split: SplitText | undefined;
        let tl: gsap.core.Timeline | undefined;
        let cancelled = false;

        document.fonts.ready.then(() => {
          if (cancelled || !headlineRef.current) return;

          tl = gsap.timeline({ defaults: { ease: GSAP_EASE } });

          // 1. Left archival margin rule + eyebrow
          tl.fromTo(
            '[data-hero-margin-rule]',
            { drawSVG: '0%' },
            { drawSVG: '100%', duration: 0.55 },
            0
          ).from(
            '[data-hero-eyebrow]',
            { x: -8, opacity: 0, duration: 0.4, clearProps: 'transform,opacity' },
            0.06
          );

          // 2. Masked headline line reveal synced in the same timeline
          split = SplitText.create(headlineRef.current, {
            type: 'lines',
            mask: 'lines',
            linesClass: 'pb-2 -mb-2',
            ignore: '[data-ink-underline]',
            autoSplit: true,
            onSplit(self) {
              return gsap.from(self.lines, {
                yPercent: 105,
                opacity: 0,
                duration: GSAP_DURATION.reveal,
                stagger: 0.08,
                ease: GSAP_EASE,
                clearProps: 'transform,opacity',
              });
            },
          });

          // 3. Pen-nib ink stroke under "scholarship"
          tl.fromTo(
            '[data-ink-stroke]',
            { drawSVG: '0%' },
            { drawSVG: '100%', duration: 0.55 },
            0.34
          )
            // 4. Subhead + CTA actions
            .from(
              '[data-hero-enter]',
              {
                y: 12,
                opacity: 0,
                duration: 0.45,
                stagger: 0.07,
                clearProps: 'transform,opacity',
              },
              0.24
            )
            // 5. Folio divider + archival inquiry sheet settle
            .fromTo(
              '[data-hero-folio-rule]',
              { drawSVG: '0%' },
              { drawSVG: '100%', duration: 0.55 },
              0.38
            )
            .from(
              '[data-hero-preview]',
              {
                y: 18,
                scale: 0.99,
                opacity: 0,
                duration: 0.55,
                clearProps: 'transform,opacity',
              },
              0.42
            );
        });

        return () => {
          cancelled = true;
          tl?.kill();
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
      <div className="max-w-6xl mx-auto">
        {/* Monograph Header with left archival margin rule */}
        <div className="relative pl-6 sm:pl-8 max-w-4xl">
          <svg
            viewBox="0 0 2 220"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="pointer-events-none absolute left-0 top-1 bottom-1 w-0.5 h-[calc(100%-0.5rem)] overflow-visible"
          >
            <line
              data-hero-margin-rule
              x1="1"
              y1="0"
              x2="1"
              y2="220"
              stroke="currentColor"
              className="text-primary/45"
              strokeWidth="1.5"
            />
          </svg>

          <p
            data-hero-eyebrow
            className="text-xs font-mono text-muted-foreground mb-5"
          >
            Philippine historiography · Graph-grounded retrieval
          </p>

          <h1
            ref={headlineRef}
            className="font-heading font-normal text-4xl sm:text-5xl lg:text-[60px] leading-[1.08] tracking-[-0.02em] text-foreground"
          >
            Historical inquiry anchored in verified{' '}
            <span className="relative inline-block">
              scholarship
              <svg
                data-ink-underline
                viewBox="0 0 220 12"
                preserveAspectRatio="none"
                aria-hidden="true"
                className="pointer-events-none absolute left-0 -bottom-1 w-full h-2.5 overflow-visible"
              >
                <path
                  data-ink-stroke
                  d="M 2 9 Q 74 2.5, 148 6 T 218 5"
                  fill="none"
                  stroke="currentColor"
                  className="text-primary/75"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h1>

          <p
            data-hero-enter
            className="mt-6 font-sans text-base sm:text-lg text-muted-foreground leading-relaxed max-w-2xl"
          >
            Istifsar traverses published historian works, maps competing archival claims, and cites every answer to the page.
          </p>

          <div data-hero-enter className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/explore"
              className="group inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-primary text-primary-foreground text-sm font-sans font-medium hover:bg-foreground transition-colors duration-150 active:scale-[0.98]"
            >
              <span>Explore archives</span>
              <HugeiconsIcon
                icon={ArrowRight01Icon}
                size={16}
                className="transition-transform duration-150 group-hover:translate-x-0.5"
              />
            </Link>

            <Link
              href="/signup"
              className="inline-flex items-center justify-center h-11 px-5 rounded-lg bg-card border border-border text-foreground text-sm font-sans font-medium hover:border-foreground/40 transition-colors duration-150 active:scale-[0.98]"
            >
              Join as historian
            </Link>
          </div>
        </div>

        {/* Drawn folio hairline separating header and inquiry sheet */}
        <div className="mt-20 sm:mt40 mb-10 sm:mb-40">
          <svg
            viewBox="0 0 1000 2"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="w-full h-0.5 overflow-visible"
          >
            <line
              data-hero-folio-rule
              x1="0"
              y1="1"
              x2="1000"
              y2="1"
              stroke="currentColor"
              className="text-border"
              strokeWidth="1"
            />
          </svg>
        </div>

        {/* Interactive Archival Inquiry Sheet */}
        <div data-hero-preview>
          <HeroDemoPreview />
        </div>
      </div>
    </section>
  );
}
