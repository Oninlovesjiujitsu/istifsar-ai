'use client';

import { useRef } from 'react';
import {
  gsap,
  useGSAP,
  GSAP_EASE,
  MOTION_QUERY,
  createScrollMaskedHeading,
} from '@/src/lib/gsap';
import AccordionItem from './AccordionItem';

const capabilities = [
  {
    title: 'An engine for academic consensus',
    text: 'Navigates a vetted database of scholarly writings to present the prevailing historical consensus alongside known debates.',
  },
  {
    title: 'A citation-driven assistant',
    text: 'Every synthesis is anchored to retrieved texts with traceable citations so you can inspect the original academic context.',
  },
  {
    title: 'A contextual navigator',
    text: 'Surfaces historiographical debates, key figures, and temporal contexts that would otherwise require manual archival review.',
  },
  {
    title: 'A human-governed platform',
    text: 'Stewarded by verified historians who review outputs, flag anomalies, and enforce academic standards.',
  },
];

const limitations = [
  {
    title: 'Not a generator of new primary research',
    text: 'Does not conduct original fieldwork, interpret uncataloged manuscripts on its own, or formulate new historical theories.',
  },
  {
    title: 'Not an arbiter of absolute truth',
    text: 'Does not deliver an unquestionable final word; it reflects the published scholarly landscape and acknowledges open disputes.',
  },
  {
    title: 'Not an autonomous oracle',
    text: 'A retrieval instrument rather than an independent thinker. Errors or anachronisms are subject to correction by verified historians.',
  },
  {
    title: 'Not a creative storyteller',
    text: 'Constrained against speculative extrapolation. When scholarly data is insufficient, it states that evidence is unavailable.',
  },
];

export default function BoundariesSection() {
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
      id="boundaries"
      ref={sectionRef}
      className="bg-background py-20 sm:py-28 px-6 border-y border-border/60 scroll-mt-16"
    >
      <div className="max-w-6xl mx-auto">
        <div className="max-w-2xl mb-12 sm:mb-14">
          <p data-reveal className="text-xs font-mono text-muted-foreground mb-3 tabular-nums">
            § 06 · Ethical limits
          </p>
          <h2
            ref={headingRef}
            className="font-heading font-normal text-3xl sm:text-4xl text-foreground tracking-[-0.015em] leading-[1.18] mb-4"
          >
            Capabilities and limits
          </h2>
          <p data-reveal className="text-sm sm:text-base font-sans text-muted-foreground leading-relaxed">
            Knowing the limits of a research tool matters as much as knowing its strengths. Istifsar assists, rather than replaces, historical scholarship.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16">
          <div data-reveal>
            <div className="border-b border-border pb-3 mb-2">
              <h3 className="font-heading font-medium text-xl text-foreground">
                What Istifsar AI is
              </h3>
              <p className="text-xs font-mono text-muted-foreground mt-1">
                Our capabilities
              </p>
            </div>
            <div>
              {capabilities.map((item, i) => (
                <AccordionItem
                  key={item.title}
                  title={item.title}
                  text={item.text}
                  defaultOpen={i === 0}
                />
              ))}
            </div>
          </div>

          <div data-reveal>
            <div className="border-b border-border pb-3 mb-2">
              <h3 className="font-heading font-medium text-xl text-foreground">
                What Istifsar AI is not
              </h3>
              <p className="text-xs font-mono text-muted-foreground mt-1">
                Our limitations
              </p>
            </div>
            <div>
              {limitations.map((item, i) => (
                <AccordionItem
                  key={item.title}
                  title={item.title}
                  text={item.text}
                  defaultOpen={i === 0}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
