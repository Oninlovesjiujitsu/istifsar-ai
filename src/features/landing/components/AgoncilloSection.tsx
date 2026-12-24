'use client';

import { useState, useRef } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Shield01Icon,
  BalanceScaleIcon,
  ChartBarIncreasingIcon,
} from '@hugeicons/core-free-icons';
import {
  gsap,
  useGSAP,
  Flip,
  GSAP_EASE,
  MOTION_QUERY,
  createScrollMaskedHeading,
} from '@/src/lib/gsap';
import AgoncilloDiagram, { type AgoncilloDiagramState } from './AgoncilloDiagram';

const valueProps: {
  id: Exclude<AgoncilloDiagramState, 'none'>;
  numeral: string;
  icon: typeof Shield01Icon;
  title: string;
  text: string;
}[] = [
  {
    id: 'constraint',
    numeral: '01',
    icon: Shield01Icon,
    title: 'The Agoncillo Principle',
    text: 'Built strictly within historiographical boundaries, drawing exclusively from the indexed writings and verified publications of credentialed historians.',
  },
  {
    id: 'contention',
    numeral: '02',
    icon: BalanceScaleIcon,
    title: 'Nodes of Contention',
    text: 'Surfaces conflicting historical interpretations across scholarly literature so readers can evaluate primary arguments side by side.',
  },
  {
    id: 'citation',
    numeral: '03',
    icon: ChartBarIncreasingIcon,
    title: 'The Citation Economy',
    text: 'Every synthesized answer traces directly to published historian texts, anchoring claims to verifiable page-level citations.',
  },
];

export default function AgoncilloSection() {
  const [activeTab, setActiveTab] = useState<AgoncilloDiagramState>('constraint');
  const sectionRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const flipStateRef = useRef<ReturnType<typeof Flip.getState> | null>(null);
  const hasMountedFlipRef = useRef(false);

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

  // React-safe Flip animation for the active vertical oxblood marker
  useGSAP(
    () => {
      if (!hasMountedFlipRef.current) {
        hasMountedFlipRef.current = true;
        return;
      }

      const mm = gsap.matchMedia();

      mm.add(MOTION_QUERY, () => {
        if (flipStateRef.current) {
          Flip.from(flipStateRef.current, {
            duration: 0.24,
            ease: GSAP_EASE,
            targets: '[data-flip-id="agoncillo-active-bar"]',
          });
          flipStateRef.current = null;
        }
      });

      return () => {
        flipStateRef.current = null;
      };
    },
    { scope: sectionRef, dependencies: [activeTab] }
  );

  const handleSelectPrinciple = (id: Exclude<AgoncilloDiagramState, 'none'>) => {
    if (id === activeTab) return;
    const bar = sectionRef.current?.querySelector('[data-flip-id="agoncillo-active-bar"]');
    if (bar) {
      flipStateRef.current = Flip.getState(bar);
    }
    setActiveTab(id);
  };

  return (
    <section
      id="agoncillo"
      ref={sectionRef}
      className="bg-background py-20 sm:py-28 px-6 scroll-mt-16"
    >
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
        {/* Left Column: Principles */}
        <div className="lg:col-span-6 flex flex-col">
          <div className="mb-8 sm:mb-10">
            <p data-reveal className="text-xs font-mono text-muted-foreground mb-3 tabular-nums">
              § 03 · Epistemic standards
            </p>
            <h2
              ref={headingRef}
              className="font-heading font-normal text-3xl sm:text-4xl text-foreground tracking-[-0.015em] leading-[1.18] mb-4"
            >
              Rigorous epistemic standards
            </h2>
            <p
              data-reveal
              className="text-sm sm:text-base font-sans text-muted-foreground leading-relaxed max-w-xl"
            >
              History is not built on speculative generation, but on verified archival records. Select a principle to inspect how each safeguard behaves.
            </p>
          </div>

          <div className="flex flex-col gap-3">
            {valueProps.map((prop) => {
              const isActive = activeTab === prop.id;
              return (
                <button
                  key={prop.id}
                  type="button"
                  data-reveal
                  aria-pressed={isActive}
                  onClick={() => handleSelectPrinciple(prop.id)}
                  className={`relative w-full text-left flex items-start gap-4 p-5 rounded-xl border transition-[background-color,border-color] duration-150 cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/30 ${
                    isActive
                      ? 'bg-card border-primary/50'
                      : 'bg-background border-border/60 hover:bg-card/50 hover:border-border'
                  }`}
                >
                  {isActive && (
                    <span
                      data-flip-id="agoncillo-active-bar"
                      aria-hidden="true"
                      className="absolute left-0 top-3.5 bottom-3.5 w-[2px] rounded-full bg-primary"
                    />
                  )}
                  <div className="w-5 shrink-0 pt-0.5 flex justify-center">
                    <HugeiconsIcon
                      icon={prop.icon}
                      size={18}
                      className={isActive ? 'text-primary' : 'text-muted-foreground'}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-baseline justify-between gap-3 mb-1.5">
                      <h3 className="font-heading font-medium text-lg text-foreground leading-snug">
                        {prop.title}
                      </h3>
                      <span className="text-xs font-mono tabular-nums text-muted-foreground shrink-0">
                        {prop.numeral}
                      </span>
                    </div>
                    <p className="text-sm font-sans text-muted-foreground leading-relaxed">
                      {prop.text}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Column: GSAP DrawSVG Ink-on-Parchment Plate */}
        <div data-reveal className="lg:col-span-6 w-full">
          <AgoncilloDiagram activeTab={activeTab} />
        </div>
      </div>
    </section>
  );
}
