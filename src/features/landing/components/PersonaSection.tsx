'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Search01Icon,
  BookBookmark02Icon,
  BalanceScaleIcon,
  HelpCircleIcon,
  Upload01Icon,
  Shield01Icon,
  ArrowRight01Icon,
} from '@hugeicons/core-free-icons';
import {
  gsap,
  useGSAP,
  GSAP_EASE,
  GSAP_DURATION,
  MOTION_QUERY,
  createScrollMaskedHeading,
} from '@/src/lib/gsap';

const readerFeatures = [
  {
    icon: Search01Icon,
    title: 'Query the Agoncillo engine',
    desc: 'Receive synthesized answers anchored strictly in verified historian literature.',
  },
  {
    icon: BalanceScaleIcon,
    title: 'Compare contention graphs',
    desc: 'Examine competing historical perspectives side by side with evidence weights.',
  },
  {
    icon: HelpCircleIcon,
    title: 'Submit research requests',
    desc: 'Flag undocumented historical gaps or fund inquiries into unindexed sources.',
  },
  {
    icon: BookBookmark02Icon,
    title: 'Curate reading lists',
    desc: 'Bookmark published writings and organize archival research topics.',
  },
];

const historianFeatures = [
  {
    icon: Upload01Icon,
    title: 'Upload historical works',
    desc: 'Index verified writings and transcriptions into the Agoncillo citation archive.',
  },
  {
    icon: HelpCircleIcon,
    title: 'Fulfill research bounties',
    desc: 'Respond to community gap requests raised by readers and researchers.',
  },
  {
    icon: Shield01Icon,
    title: 'Verified scholar accreditation',
    desc: 'Earn verified historian status through administrative credential review.',
  },
  {
    icon: BalanceScaleIcon,
    title: 'Annotate nodes of contention',
    desc: 'Steward documented evidence weights and historiographical controversy nodes.',
  },
];

export default function PersonaSection() {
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

        gsap.from('[data-persona-rule]', {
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
      id="personas"
      ref={sectionRef}
      className="py-20 sm:py-28 px-6 bg-card/45 border-y border-border/60 scroll-mt-16"
    >
      <div className="max-w-6xl mx-auto">
        <div className="max-w-2xl mb-12 sm:mb-14">
          <p data-reveal className="text-xs font-mono text-muted-foreground mb-3 tabular-nums">
            § 04 · Ecosystem
          </p>
          <h2
            ref={headingRef}
            className="font-heading font-normal text-3xl sm:text-4xl text-foreground tracking-[-0.015em] leading-[1.18] mb-4"
          >
            Built for scholars and curious readers
          </h2>
          <p data-reveal className="text-sm sm:text-base font-sans text-muted-foreground leading-relaxed">
            Whether tracing the evidence behind a historical debate or cataloging primary records, both roles operate inside the same verified archive.
          </p>
        </div>

        <div data-persona-rule className="h-px bg-border/70 w-full" />

        <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-border/70">
          {/* History readers & researchers */}
          <div data-reveal className="py-8 lg:py-10 lg:pr-12 flex flex-col justify-between gap-8">
            <div>
              <div className="mb-6">
                <p className="text-xs font-mono text-muted-foreground mb-1.5">
                  Explore &amp; discover
                </p>
                <h3 className="font-heading font-medium text-2xl text-foreground mb-2">
                  History readers &amp; researchers
                </h3>
                <p className="text-sm font-sans text-muted-foreground leading-relaxed">
                  Study Philippine history through cited historian writings rather than unverified summaries.
                </p>
              </div>

              <ul className="divide-y divide-border/50 border-t border-border/50">
                {readerFeatures.map((item) => (
                  <li key={item.title} className="py-3.5 flex items-start gap-3">
                    <span className="w-5 shrink-0 pt-0.5 flex justify-center">
                      <HugeiconsIcon icon={item.icon} size={18} className="text-muted-foreground" />
                    </span>
                    <div>
                      <h4 className="text-sm font-sans font-medium text-foreground mb-0.5">
                        {item.title}
                      </h4>
                      <p className="text-xs sm:text-sm font-sans text-muted-foreground leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <Link
              href="/explore"
              className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-primary text-primary-foreground text-sm font-sans font-medium hover:bg-foreground transition-colors duration-150 w-full sm:w-fit"
            >
              <span>Start exploring archives</span>
              <HugeiconsIcon icon={ArrowRight01Icon} size={16} />
            </Link>
          </div>

          {/* Verified historians & scholars */}
          <div data-reveal className="py-8 lg:py-10 lg:pl-12 flex flex-col justify-between gap-8">
            <div>
              <div className="mb-6">
                <p className="text-xs font-mono text-muted-foreground mb-1.5">
                  Catalog &amp; contribute
                </p>
                <h3 className="font-heading font-medium text-2xl text-foreground mb-2">
                  Verified historians &amp; scholars
                </h3>
                <p className="text-sm font-sans text-muted-foreground leading-relaxed">
                  Preserve primary documentation, expand the indexed vault, and resolve open research requests.
                </p>
              </div>

              <ul className="divide-y divide-border/50 border-t border-border/50">
                {historianFeatures.map((item) => (
                  <li key={item.title} className="py-3.5 flex items-start gap-3">
                    <span className="w-5 shrink-0 pt-0.5 flex justify-center">
                      <HugeiconsIcon icon={item.icon} size={18} className="text-muted-foreground" />
                    </span>
                    <div>
                      <h4 className="text-sm font-sans font-medium text-foreground mb-0.5">
                        {item.title}
                      </h4>
                      <p className="text-xs sm:text-sm font-sans text-muted-foreground leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <Link
              href="/signup"
              className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-card border border-border text-foreground text-sm font-sans font-medium hover:border-foreground/40 transition-colors duration-150 w-full sm:w-fit"
            >
              <span>Apply as verified historian</span>
              <HugeiconsIcon icon={ArrowRight01Icon} size={16} />
            </Link>
          </div>
        </div>

        <div data-persona-rule className="h-px bg-border/70 w-full" />
      </div>
    </section>
  );
}
