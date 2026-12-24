'use client';

import { useState, useRef, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowRight01Icon,
  Search01Icon,
  BookOpen01Icon,
} from '@hugeicons/core-free-icons';
import {
  gsap,
  useGSAP,
  SplitText,
  GSAP_EASE,
  GSAP_DURATION,
  MOTION_QUERY,
} from '@/src/lib/gsap';

const SAMPLE_INQUIRIES = [
  {
    label: 'Rizal retraction (1896)',
    query: 'Did Jose Rizal sign a retraction document before his execution in 1896?',
  },
  {
    label: 'Tejeros Convention',
    query: 'What caused the factional dispute at the 1897 Tejeros Convention?',
  },
  {
    label: 'Cavite Mutiny (1872)',
    query: 'How do primary accounts differ on the causes of the 1872 Cavite Mutiny?',
  },
  {
    label: 'Malolos Republic',
    query: 'How did the Malolos Congress frame sovereignty in the 1899 Constitution?',
  },
] as const;

type ArchivePulseStats = {
  sourcesCount: number;
  debatesCount: number;
  inquiriesCount: number;
};

type Props = {
  stats: ArchivePulseStats;
};

export default function ExploreHero({ stats }: Props) {
  const router = useRouter();
  const [query, setQuery] = useState('');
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

          tl.fromTo(
            '[data-explore-margin-rule]',
            { drawSVG: '0%' },
            { drawSVG: '100%', duration: 0.5 },
            0
          ).from(
            '[data-explore-eyebrow]',
            { x: -8, opacity: 0, duration: 0.35, clearProps: 'transform,opacity' },
            0.05
          );

          split = SplitText.create(headlineRef.current, {
            type: 'lines',
            mask: 'lines',
            linesClass: 'pb-1.5 -mb-1.5',
            autoSplit: true,
            onSplit(self) {
              return gsap.from(self.lines, {
                yPercent: 105,
                opacity: 0,
                duration: GSAP_DURATION.reveal,
                stagger: 0.07,
                ease: GSAP_EASE,
                clearProps: 'transform,opacity',
              });
            },
          });

          tl.from(
            '[data-explore-enter]',
            {
              y: 12,
              opacity: 0,
              duration: 0.42,
              stagger: 0.06,
              clearProps: 'transform,opacity',
            },
            0.18
          ).fromTo(
            '[data-explore-folio-rule]',
            { drawSVG: '0%' },
            { drawSVG: '100%', duration: 0.55 },
            0.34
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

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      router.push('/explore/new');
      return;
    }
    router.push(`/explore/new?q=${encodeURIComponent(trimmed)}`);
  };

  return (
    <header ref={sectionRef} className="mb-14 sm:mb-18">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        data-explore-eyebrow
        className="mb-6 flex items-center gap-2 text-xs font-mono text-muted-foreground"
      >
        <Link href="/documents" className="hover:text-primary transition-colors">
          Archive
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-foreground">Explore</span>
      </nav>

      {/* Monograph Header with left DrawSVG margin rule */}
      <div className="relative pl-5 sm:pl-6 max-w-4xl">
        <svg
          viewBox="0 0 2 180"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute left-0 top-1 bottom-1 w-0.5 h-[calc(100%-0.5rem)] overflow-visible"
        >
          <line
            data-explore-margin-rule
            x1="1"
            y1="0"
            x2="1"
            y2="180"
            stroke="currentColor"
            className="text-primary/45"
            strokeWidth="1.5"
          />
        </svg>

        <p
          data-explore-eyebrow
          className="text-xs font-mono text-muted-foreground mb-3"
        >
          Discovery Hub · Historiographical index & community requests
        </p>

        <h1
          ref={headlineRef}
          className="font-heading font-normal text-3xl sm:text-4xl lg:text-[48px] leading-[1.1] tracking-[-0.02em] text-foreground max-w-3xl"
        >
          The Frontier of History
        </h1>

        <p
          data-explore-enter
          className="mt-4 font-sans text-sm sm:text-base text-muted-foreground leading-relaxed max-w-2xl"
        >
          Interrogate indexed scholarship, inspect active historiographical debates, and signal missing archival sources for verified historians.
        </p>

        {/* Live Archive Pulse Strip */}
        <div
          data-explore-enter
          className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-mono text-muted-foreground tabular-nums"
        >
          <span>
            <strong className="font-medium text-foreground">{stats.sourcesCount.toLocaleString()}</strong>{' '}
            published sources
          </span>
          <span className="text-border" aria-hidden="true">·</span>
          <span>
            <strong className="font-medium text-foreground">{stats.debatesCount.toLocaleString()}</strong>{' '}
            active debates
          </span>
          <span className="text-border" aria-hidden="true">·</span>
          <span>
            <strong className="font-medium text-foreground">{stats.inquiriesCount.toLocaleString()}</strong>{' '}
            community requests
          </span>
        </div>
      </div>

      {/* Integrated Archival Inquiry Strip */}
      <div
        data-explore-enter
        className="mt-8 rounded-xl border border-border bg-card p-4 sm:p-5 shadow-xs"
      >
        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <form onSubmit={handleSubmit} className="flex-1 flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground">
                <HugeiconsIcon icon={Search01Icon} size={16} />
              </span>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Ask the archive about an event, primary source, or historian..."
                aria-label="Ask the archive a historical question"
                className="w-full h-11 rounded-lg border border-border bg-background pl-10 pr-4 text-sm font-sans text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:border-primary/60 focus:ring-2 focus:ring-primary/15 transition-colors"
              />
            </div>

            <button
              type="submit"
              className="group shrink-0 inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-primary text-primary-foreground text-sm font-sans font-medium hover:bg-foreground transition-colors duration-150 active:scale-[0.98] cursor-pointer"
            >
              <span>Inquire</span>
              <HugeiconsIcon
                icon={ArrowRight01Icon}
                size={15}
                className="transition-transform duration-150 group-hover:translate-x-0.5"
              />
            </button>
          </form>

          <Link
            href="/documents"
            className="shrink-0 inline-flex items-center justify-center gap-2 h-11 px-4 rounded-lg border border-border bg-background text-sm font-sans font-medium text-foreground hover:border-foreground/40 transition-colors duration-150"
          >
            <HugeiconsIcon icon={BookOpen01Icon} size={15} className="text-primary" />
            <span>Browse Archive</span>
          </Link>
        </div>

        {/* Sample Inquiry Prompts */}
        <div className="mt-3.5 pt-3.5 border-t border-border/60 flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-mono text-muted-foreground mr-1">
            Sample inquiries:
          </span>
          {SAMPLE_INQUIRIES.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() =>
                router.push(`/explore/new?q=${encodeURIComponent(item.query)}`)
              }
              className="inline-flex items-center gap-1 rounded-md border border-border/80 bg-background/70 px-2.5 py-1 text-xs font-sans text-muted-foreground hover:text-foreground hover:border-primary/45 hover:bg-background transition-colors cursor-pointer"
            >
              <span>{item.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Drawn folio hairline separating Hero and § 01 */}
      <div className="mt-10 sm:mt-12">
        <svg
          viewBox="0 0 1000 2"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="w-full h-0.5 overflow-visible"
        >
          <line
            data-explore-folio-rule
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
    </header>
  );
}
