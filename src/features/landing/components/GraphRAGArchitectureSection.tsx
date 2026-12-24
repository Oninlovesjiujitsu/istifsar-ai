'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import {
  gsap,
  useGSAP,
  GSAP_EASE,
  MOTION_QUERY,
  createScrollMaskedHeading,
} from '@/src/lib/gsap';

const steps = [
  {
    number: '01',
    stage: 'Ingestion & extraction',
    title: 'Entity & relationship extraction',
    description:
      'As manuscripts enter the archive, structured extraction parses full text for scholars, events, dates, locations, claims, and directed relationships.',
    specimenLabel: 'Extracted entities',
    specimen: (
      <div className="space-y-1.5 font-mono text-xs text-foreground/90">
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">historian</span>
          <span>T. Agoncillo</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">event</span>
          <span>Tejeros (1897)</span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted-foreground">claim</span>
          <span className="text-primary">Election disputes</span>
        </div>
      </div>
    ),
    details: [
      { label: 'Entities', val: 'Historian, event, claim, date' },
      { label: 'Edges', val: 'Argues, contradicts, cites' },
      { label: 'Matching', val: '3072-dim vector dedup' },
    ],
  },
  {
    number: '02',
    stage: 'Graph search engine',
    title: 'Recursive graph traversal',
    description:
      'For each inquiry, recursive SQL traversal follows relationship edges up to 3 hops to gather multi-hop context and conflicting claims across documents.',
    specimenLabel: 'Traversal edge',
    specimen: (
      <div className="flex items-center justify-between gap-3 font-mono text-xs py-2.5">
        <span className="text-foreground shrink-0">Agoncillo</span>
        <div className="flex flex-col items-center flex-1 max-w-[100px]">
          <span className="text-primary text-[11px] leading-none">contradicts</span>
          <svg
            viewBox="0 0 80 2"
            className="w-full h-[2px] mt-1 overflow-visible"
            aria-hidden="true"
          >
            <line
              data-contradicts-line
              x1="0"
              y1="1"
              x2="80"
              y2="1"
              stroke="currentColor"
              className="text-primary"
              strokeWidth="1.25"
            />
          </svg>
        </div>
        <span className="text-foreground shrink-0">Alvarez</span>
      </div>
    ),
    details: [
      { label: 'Traversal', val: 'Recursive CTE in PostgreSQL' },
      { label: 'Contention', val: 'Surfaces competing views' },
      { label: 'Depth', val: 'Up to 3 relationship hops' },
    ],
  },
  {
    number: '03',
    stage: 'Grounded retrieval',
    title: 'Tri-signal RRF synthesis',
    description:
      'Vector search, full-text keywords, and graph proximity combine via Reciprocal Rank Fusion to draft answers strictly anchored to retrieved pages.',
    specimenLabel: 'Citation output',
    specimen: (
      <div className="font-serif text-xs sm:text-[13px] text-foreground/90 leading-relaxed py-1">
        &ldquo;Agoncillo argues that&hellip;&rdquo;{' '}
        <span
          data-step3-cite
          className="inline-block font-mono text-[11px] text-primary bg-primary/[0.07] px-1.5 py-0.5 rounded tabular-nums"
        >
          [Agoncillo 1956, p. 112]
        </span>
      </div>
    ),
    details: [
      { label: 'Fusion', val: 'pgvector + FTS + graph' },
      { label: 'Gate', val: 'Similarity ≥ 0.75' },
      { label: 'Citations', val: 'Page-level source chips' },
    ],
  },
];

export default function GraphRAGArchitectureSection() {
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

        const tl = gsap.timeline({
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 75%',
            once: true,
          },
        });

        tl.from('[data-header-meta]', {
          y: 8,
          opacity: 0,
          duration: 0.35,
          stagger: 0.05,
          ease: GSAP_EASE,
          clearProps: 'transform,opacity',
        })
          .fromTo(
            '[data-pipeline-trace]',
            { drawSVG: '0%' },
            { drawSVG: '100%', duration: 0.85, ease: GSAP_EASE },
            '<'
          )
          .from(
            '[data-pipeline-station]',
            {
              scale: 0,
              opacity: 0,
              transformOrigin: 'center',
              duration: 0.25,
              stagger: 0.24,
              ease: GSAP_EASE,
            },
            '<'
          )
          .from(
            '[data-step-col]',
            {
              y: 12,
              opacity: 0,
              duration: 0.45,
              stagger: 0.16,
              ease: GSAP_EASE,
              clearProps: 'transform,opacity',
            },
            '<0.05'
          )
          .fromTo(
            '[data-contradicts-line]',
            { drawSVG: '0%' },
            { drawSVG: '100%', duration: 0.35, ease: GSAP_EASE },
            '-=0.25'
          )
          .from(
            '[data-step3-cite]',
            {
              opacity: 0,
              y: 3,
              duration: 0.24,
              ease: GSAP_EASE,
              clearProps: 'transform,opacity',
            },
            '-=0.15'
          )
          .from(
            '[data-constraint-footer]',
            {
              y: 10,
              opacity: 0,
              duration: 0.4,
              ease: GSAP_EASE,
              clearProps: 'transform,opacity',
            },
            '-=0.15'
          );

        return () => {
          revertHeading();
        };
      });
    },
    { scope: sectionRef }
  );

  return (
    <section
      id="graph-rag"
      ref={sectionRef}
      className="py-20 sm:py-28 px-6 bg-card/45 border-y border-border/60 scroll-mt-16"
    >
      <div className="max-w-6xl mx-auto">
        <div className="max-w-2xl mb-12 sm:mb-16">
          <p data-header-meta className="text-xs font-mono text-muted-foreground mb-3 tabular-nums">
            § 02 · Retrieval architecture
          </p>
          <h2
            ref={headingRef}
            className="font-heading font-normal text-3xl sm:text-4xl text-foreground tracking-[-0.015em] leading-[1.18] mb-4"
          >
            How Graph RAG grounds every answer
          </h2>
          <p data-header-meta className="text-sm sm:text-base font-sans text-muted-foreground leading-relaxed">
            Combining vector similarity, full-text keyword indexing, and knowledge graph traversal to keep responses tethered to documented sources.
          </p>
        </div>

        {/* Continuous horizontal SVG ink trace connecting steps 01–03 */}
        <div className="hidden lg:block relative mb-4">
          <svg
            viewBox="0 0 1080 20"
            className="w-full h-5 overflow-visible"
            aria-hidden="true"
          >
            <line
              x1="6"
              y1="10"
              x2="1074"
              y2="10"
              stroke="currentColor"
              className="text-border/80"
              strokeWidth="1"
            />
            <path
              data-pipeline-trace
              d="M 6 10 L 1074 10"
              fill="none"
              stroke="currentColor"
              className="text-primary"
              strokeWidth="1.5"
            />
            <circle data-pipeline-station cx="6" cy="10" r="3.5" className="fill-primary" />
            <circle data-pipeline-station cx="374" cy="10" r="3.5" className="fill-primary" />
            <circle data-pipeline-station cx="742" cy="10" r="3.5" className="fill-primary" />
          </svg>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-10 lg:gap-8">
          {steps.map((step) => (
            <div key={step.number} data-step-col className="flex flex-col h-full">
              <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-border/70 lg:border-b-0 mb-4 lg:mb-5">
                <span className="font-mono text-xs text-primary tabular-nums font-medium">
                  {step.number}
                </span>
                <span className="font-sans text-xs text-muted-foreground">
                  {step.stage}
                </span>
              </div>

              <h3 className="font-heading font-medium text-xl text-foreground mb-2.5 leading-snug">
                {step.title}
              </h3>

              <p className="text-sm font-sans text-muted-foreground leading-relaxed mb-6 flex-1">
                {step.description}
              </p>

              {/* Minimal specimen plate */}
              <div className="rounded-lg border border-border/80 bg-background/80 p-4 mb-6">
                <div className="text-[11px] font-mono text-muted-foreground mb-2 pb-1.5 border-b border-border/50">
                  {step.specimenLabel}
                </div>
                {step.specimen}
              </div>

              <dl className="divide-y divide-border/50 border-t border-border/60 text-xs font-sans">
                {step.details.map((d) => (
                  <div key={d.label} className="py-2 flex items-center justify-between gap-3">
                    <dt className="text-muted-foreground">{d.label}</dt>
                    <dd className="text-foreground font-mono text-[11px] tabular-nums text-right">
                      {d.val}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>

        {/* Quiet Agoncillo Constraint Footer */}
        <div
          data-constraint-footer
          className="mt-14 pt-8 border-t border-border/70 flex flex-col sm:flex-row sm:items-center justify-between gap-6"
        >
          <div className="max-w-2xl">
            <h3 className="font-heading font-medium text-lg text-foreground mb-1">
              The Agoncillo constraint at every layer
            </h3>
            <p className="text-sm font-sans text-muted-foreground leading-relaxed">
              Retrieval is gated at a <span className="font-mono text-xs text-foreground tabular-nums">≥ 0.75</span> similarity threshold. When no verified document supports a question, Istifsar responds <em>&ldquo;No document, no history&rdquo;</em> and records the research gap.
            </p>
          </div>

          <Link
            href="/explore"
            className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-lg bg-card border border-border text-sm font-sans font-medium text-foreground hover:border-foreground/40 transition-colors duration-150 shrink-0 w-fit"
          >
            <span>Test graph retrieval</span>
            <HugeiconsIcon icon={ArrowRight01Icon} size={15} />
          </Link>
        </div>
      </div>
    </section>
  );
}
