'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import {
  gsap,
  useGSAP,
  GSAP_EASE,
  GSAP_DURATION,
  MOTION_QUERY,
  createScrollMaskedHeading,
} from '@/src/lib/gsap';

const pillars = [
  {
    id: 'agoncillo-engine',
    numeral: 'I',
    title: 'Agoncillo Graph RAG Engine',
    description:
      'Traverses entity networks and historical relationships to retrieve multi-hop context that flat keyword search misses. Every answer cites verified source passages.',
    highlights: [
      'Graph-guided entity traversal',
      'Page-level citation anchoring',
      'Multi-hop relationship resolution',
    ],
    ctaText: 'Test Agoncillo engine',
    ctaHref: '/explore',
  },
  {
    id: 'contention-explorer',
    numeral: 'II',
    title: 'Nodes of Contention',
    description:
      'History is rarely monolithic. Istifsar surfaces documented conflicting perspectives side by side, showing evidence context without forcing a false consensus.',
    highlights: [
      'Side-by-side argument comparison',
      'Documented evidence weighting',
      'Historical context mapping',
    ],
    ctaText: 'Explore contention graph',
    ctaHref: '/explore',
  },
  {
    id: 'research-bounties',
    numeral: 'III',
    title: 'Research Bounties & Gaps',
    description:
      'When readers encounter undocumented gaps or missing primary sources, they post research requests for verified historians to investigate and catalog.',
    highlights: [
      'Community research request board',
      'Historical gap categorization',
      'Verified historian fulfillment',
    ],
    ctaText: 'Browse research requests',
    ctaHref: '/explore',
  },
];

export default function PlatformPillarsSection() {
  const sectionRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add(MOTION_QUERY, () => {
        const revertHeading = createScrollMaskedHeading(
          headingRef.current,
          sectionRef.current
        );

        gsap.from('[data-rule]', {
          scaleX: 0,
          transformOrigin: 'left center',
          duration: GSAP_DURATION.reveal,
          stagger: 0.08,
          ease: GSAP_EASE,
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 80%',
            once: true,
          },
        });

        gsap.from('[data-reveal]', {
          y: 10,
          opacity: 0,
          duration: 0.45,
          stagger: 0.06,
          ease: GSAP_EASE,
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 78%',
            once: true,
          },
        });

        return () => {
          revertHeading();
        };
      });
    },
    { scope: sectionRef }
  );

  return (
    <section
      id="pillars"
      ref={sectionRef}
      className="pt-16 sm:pt-20 pb-20 sm:pb-28 px-6 bg-background scroll-mt-16"
    >
      <div className="max-w-6xl mx-auto">
        <div className="max-w-2xl mb-10 sm:mb-14">
          <p data-reveal className="text-xs font-mono text-muted-foreground mb-3 tabular-nums">
            § 01 · Capabilities
          </p>
          <h2
            ref={headingRef}
            className="font-heading font-normal text-3xl sm:text-4xl text-foreground tracking-[-0.015em] leading-[1.18] mb-4"
          >
            Built for verifiable historical research
          </h2>
          <p data-reveal className="text-sm sm:text-base font-sans text-muted-foreground leading-relaxed">
            Designed to lower hallucination risk, surface historiographical debates, and connect readers directly to published scholar literature.
          </p>
        </div>

        <div data-rule className="h-px bg-border/80 w-full" />

        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-border/70">
          {pillars.map((pillar) => (
            <article
              key={pillar.id}
              data-reveal
              className="py-8 md:py-10 md:px-8 first:md:pl-0 last:md:pr-0 flex flex-col justify-between gap-6"
            >
              <div>
                <div className="text-xs font-mono text-muted-foreground mb-4">
                  {pillar.numeral}
                </div>

                <h3 className="font-heading font-medium text-xl text-foreground mb-3 leading-snug">
                  {pillar.title}
                </h3>

                <p className="text-sm font-sans text-muted-foreground leading-relaxed">
                  {pillar.description}
                </p>

                <ul className="mt-6 divide-y divide-border/50 border-t border-border/50 text-xs sm:text-sm font-sans text-foreground/85">
                  {pillar.highlights.map((item) => (
                    <li key={item} className="py-2.5 flex items-center gap-2.5">
                      <span className="text-muted-foreground font-mono" aria-hidden="true">
                        —
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href={pillar.ctaHref}
                className="inline-flex items-center gap-1.5 text-sm font-sans font-medium text-primary hover:text-foreground transition-colors duration-150 w-fit"
              >
                <span>{pillar.ctaText}</span>
                <HugeiconsIcon icon={ArrowRight01Icon} size={15} />
              </Link>
            </article>
          ))}
        </div>

        <div data-rule data-rule-bottom className="h-px bg-border/80 w-full" />
      </div>
    </section>
  );
}
