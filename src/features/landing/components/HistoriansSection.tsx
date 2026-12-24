'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { HugeiconsIcon } from '@hugeicons/react';
import { BookOpen02Icon } from '@hugeicons/core-free-icons';
import {
  gsap,
  useGSAP,
  GSAP_EASE,
  MOTION_QUERY,
  createScrollMaskedHeading,
} from '@/src/lib/gsap';

export default function HistoriansSection() {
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

        gsap.from('[data-reveal]', {
          y: 10,
          opacity: 0,
          duration: 0.45,
          stagger: 0.06,
          ease: GSAP_EASE,
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 80%',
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
      id="historians"
      ref={sectionRef}
      className="py-20 sm:py-28 px-6 text-center max-w-2xl mx-auto scroll-mt-16"
    >
      <p data-reveal className="text-xs font-mono text-muted-foreground mb-4">
        § 07 · Historian stewardship
      </p>

      <h2
        ref={headingRef}
        className="font-heading font-normal text-3xl sm:text-4xl text-foreground tracking-[-0.015em] leading-[1.18] mb-5"
      >
        History is not just preserved; it is understood
      </h2>

      <p
        data-reveal
        className="text-sm sm:text-base font-sans text-muted-foreground leading-relaxed mb-8"
      >
        Contributor access to the Istifsar archive is granted through admin verification. We invite credentialed historians to help steward the record.
      </p>

      <div data-reveal>
        <Link
          href="/signup"
          className="inline-flex items-center justify-center gap-2 h-11 px-6 rounded-lg bg-card border border-primary/50 text-foreground text-sm font-sans font-medium hover:bg-primary hover:text-primary-foreground hover:border-primary transition-colors duration-150"
        >
          <span>Sign up for historian access</span>
          <HugeiconsIcon icon={BookOpen02Icon} size={16} />
        </Link>
      </div>
    </section>
  );
}
