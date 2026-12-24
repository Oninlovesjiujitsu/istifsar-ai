'use client';

import { useState, useRef } from 'react';
import Link from 'next/link';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  BookOpen02Icon,
  BalanceScaleIcon,
  Search01Icon,
  ArrowRight01Icon,
  DatabaseIcon,
  Shield01Icon,
} from '@hugeicons/core-free-icons';
import {
  gsap,
  useGSAP,
  Flip,
  SplitText,
  GSAP_EASE,
  GSAP_DURATION,
  MOTION_QUERY,
} from '@/src/lib/gsap';

type PreviewTab = 'consensus' | 'contention' | 'citations';
type QueryKey = 'rizal' | 'tejeros';

type ContentionSide = {
  title: string;
  dotClass: string;
  body: string;
  authors: string;
};

type CitationItem = {
  author: string;
  year: string;
  title: string;
  publisher: string;
  pages: string;
};

type SampleQuery = {
  label: string;
  question: string;
  sourceSummary: string;
  footnote: string;
  contention: [ContentionSide, ContentionSide];
  citations: CitationItem[];
  previewNote: string;
};

const QUERIES: Record<QueryKey, SampleQuery> = {
  rizal: {
    label: 'Rizal (1896)',
    question: 'Did Jose Rizal sign a retraction document before execution?',
    sourceSummary: 'Synthesized from 4 published historian works (Guerrero, Schumacher, Coates, Zaide)',
    footnote:
      'Statements without a matching passage in the verified archive are withheld instead of extrapolated.',
    contention: [
      {
        title: 'Authenticity position',
        dotClass: 'bg-primary',
        body: "Holds that the 1935 text matches Rizal's handwriting, supported by eyewitness accounts from Jesuit priests present at Fort Santiago (Fr. Balaguer, Fr. Viza).",
        authors: 'Authors: Schumacher, Guerrero, Cavanna',
      },
      {
        title: 'Skeptical position',
        dotClass: 'bg-[#9e3f35]',
        body: 'Notes spelling variations (“mi calidad” vs. “mi cualidad”) across published copies and emphasizes the 39-year delay before the manuscript surfaced.',
        authors: 'Authors: Palma, Pascual, Hessel',
      },
    ],
    citations: [
      {
        author: 'Schumacher, John N., S.J.',
        year: '1991',
        title: 'The Making of a Nation: Essays on Nineteenth-Century Philippine Nationalism',
        publisher: 'Ateneo de Manila University Press',
        pages: 'pp. 91–105',
      },
      {
        author: 'Guerrero, Leon Ma.',
        year: '1963',
        title: 'The First Filipino: A Biography of José Rizal',
        publisher: 'National Heroes Commission',
        pages: 'pp. 420–445',
      },
      {
        author: 'Pascual, Ricardo R.',
        year: '1950',
        title: 'Rizal Beyond the Grave: A Critical Study of Jose Rizal’s Retraction',
        publisher: 'Luzon Publishing House',
        pages: 'pp. 12–68',
      },
    ],
    previewNote: 'Preview drawn from Philippine historiography',
  },
  tejeros: {
    label: 'Tejeros (1897)',
    question: 'Was the 1897 Tejeros Convention election marred by ballot fraud?',
    sourceSummary: 'Synthesized from 3 published works (Agoncillo, Alvarez, Ricarte)',
    footnote:
      'Conflicting eyewitness memoirs and later syntheses remain linked to their originating pages.',
    contention: [
      {
        title: 'Pre-filled ballot account',
        dotClass: 'bg-[#9e3f35]',
        body: 'Eyewitness accounts by Magdiwang delegates assert that some ballots handed out before voting were already inscribed with preferred Magdalo candidates.',
        authors: 'Authors: Alvarez, Ricarte',
      },
      {
        title: 'Factional confrontation account',
        dotClass: 'bg-primary',
        body: "Situates Bonifacio's annulment of the election within deep Magdiwang–Magdalo rivalry and Daniel Tirona's public objection to Bonifacio's legal credentials.",
        authors: 'Authors: Agoncillo, Corpuz',
      },
    ],
    citations: [
      {
        author: 'Agoncillo, Teodoro A.',
        year: '1956',
        title: 'The Revolt of the Masses: The Story of Bonifacio and the Katipunan',
        publisher: 'University of the Philippines Press',
        pages: 'pp. 206–218',
      },
      {
        author: 'Alvarez, Santiago V.',
        year: '1992',
        title: 'The Katipunan and the Revolution: Memoirs of a General',
        publisher: 'Ateneo de Manila University Press',
        pages: 'pp. 82–89',
      },
      {
        author: 'Ricarte, Artemio',
        year: '1963',
        title: 'Memoirs of General Artemio Ricarte',
        publisher: 'National Heroes Commission',
        pages: 'pp. 35–43',
      },
    ],
    previewNote: 'Preview drawn from Philippine revolutionary memoirs',
  },
};

const tabs: { id: PreviewTab; label: string; icon: typeof BookOpen02Icon }[] = [
  { id: 'consensus', label: 'Historian synthesis', icon: BookOpen02Icon },
  { id: 'contention', label: 'Nodes of contention', icon: BalanceScaleIcon },
  { id: 'citations', label: 'Source citations', icon: DatabaseIcon },
];

const QUERY_KEYS: QueryKey[] = ['rizal', 'tejeros'];

function SynthesisBody({ queryKey }: { queryKey: QueryKey }) {
  if (queryKey === 'rizal') {
    return (
      <>
        Historians remain divided into two scholarly traditions regarding Jose Rizal&apos;s alleged retraction document discovered in 1935 by Fr. Manuel Garcia. Scholars such as{' '}
        <span
          data-cite-chip
          className="inline-block font-mono text-xs text-primary bg-primary/[0.07] px-1.5 py-0.5 rounded tabular-nums"
        >
          [Schumacher, 1991]
        </span>{' '}
        and{' '}
        <span
          data-cite-chip
          className="inline-block font-mono text-xs text-primary bg-primary/[0.07] px-1.5 py-0.5 rounded tabular-nums"
        >
          [Guerrero, 1963]
        </span>{' '}
        conclude that the manuscript is authentic based on forensic handwriting analysis, viewing it as a return to personal faith rather than political surrender. Conversely, historians such as{' '}
        <span
          data-cite-chip
          className="inline-block font-mono text-xs text-primary bg-primary/[0.07] px-1.5 py-0.5 rounded"
        >
          [Zafra]
        </span>{' '}
        and critical analysts point to textual discrepancies between the 1896 newspaper transcripts and the 1935 manuscript.
      </>
    );
  }

  return (
    <>
      Primary revolutionary memoirs by{' '}
      <span
        data-cite-chip
        className="inline-block font-mono text-xs text-primary bg-primary/[0.07] px-1.5 py-0.5 rounded tabular-nums"
      >
        [Alvarez, 1927]
      </span>{' '}
      and{' '}
      <span
        data-cite-chip
        className="inline-block font-mono text-xs text-primary bg-primary/[0.07] px-1.5 py-0.5 rounded tabular-nums"
      >
        [Ricarte, 1927]
      </span>{' '}
      report that ballots distributed at Tejeros were already filled out prior to voting, fuelling suspicion of organized manipulation. In contrast,{' '}
      <span
        data-cite-chip
        className="inline-block font-mono text-xs text-primary bg-primary/[0.07] px-1.5 py-0.5 rounded tabular-nums"
      >
        [Agoncillo, 1956]
      </span>{' '}
      situates Bonifacio&apos;s annulment of the election within deep Magdiwang&ndash;Magdalo factional rivalry and Daniel Tirona&apos;s challenge to Bonifacio&apos;s credentials.
    </>
  );
}

export default function HeroDemoPreview() {
  const [activeTab, setActiveTab] = useState<PreviewTab>('consensus');
  const [queryKey, setQueryKey] = useState<QueryKey>('rizal');
  const [runCount, setRunCount] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const flipStateRef = useRef<ReturnType<typeof Flip.getState> | null>(null);
  const hasMountedTabRef = useRef(false);

  const currentQuery = QUERIES[queryKey];

  // React-safe Flip animation for the active tab underline + tab panel fade
  useGSAP(
    () => {
      if (!hasMountedTabRef.current) {
        hasMountedTabRef.current = true;
        return;
      }

      const mm = gsap.matchMedia();

      mm.add(MOTION_QUERY, () => {
        if (flipStateRef.current) {
          Flip.from(flipStateRef.current, {
            duration: 0.24,
            ease: GSAP_EASE,
            targets: '[data-flip-id="hero-tab-indicator"]',
          });
          flipStateRef.current = null;
        }

        if (panelRef.current) {
          gsap.fromTo(
            panelRef.current,
            { opacity: 0, y: 6 },
            {
              opacity: 1,
              y: 0,
              duration: GSAP_DURATION.fast,
              ease: GSAP_EASE,
              clearProps: 'transform,opacity',
            }
          );
        }
      });

      return () => {
        flipStateRef.current = null;
      };
    },
    { scope: containerRef, dependencies: [activeTab] }
  );

  // Choreographed live retrieval timeline triggered on Re-run or query switch
  useGSAP(
    () => {
      if (runCount === 0) return;

      const mm = gsap.matchMedia();

      mm.add(MOTION_QUERY, () => {
        let split: SplitText | undefined;
        let cancelled = false;

        // 1. Sweep progress hairline across top edge of the panel
        const sweep = containerRef.current?.querySelector('[data-sweep-bar]');
        if (sweep) {
          gsap
            .timeline()
            .set(sweep, { scaleX: 0, opacity: 1 })
            .to(sweep, { scaleX: 1, duration: 0.36, ease: GSAP_EASE })
            .to(sweep, { opacity: 0, duration: 0.2 });
        }

        // 2. Count up threshold readout in tabular mono (0.00 -> 0.75)
        const thresholdEl = containerRef.current?.querySelector('[data-threshold-val]');
        if (thresholdEl) {
          const proxy = { val: 0 };
          gsap.to(proxy, {
            val: 0.75,
            duration: 0.42,
            ease: GSAP_EASE,
            onUpdate: () => {
              thresholdEl.textContent = `Threshold ≥ ${proxy.val.toFixed(2)}`;
            },
          });
        }

        // 3. Consensus tab: SplitText masked line reveal + sequential citation stamps
        const bodyEl = containerRef.current?.querySelector<HTMLElement>('[data-synthesis-body]');
        if (bodyEl) {
          document.fonts.ready.then(() => {
            if (cancelled || !bodyEl.isConnected) return;

            split = SplitText.create(bodyEl, {
              type: 'lines',
              mask: 'lines',
              linesClass: 'pb-0.5 -mb-0.5',
              ignore: '[data-cite-chip]',
              onSplit(self) {
                return gsap.from(self.lines, {
                  yPercent: 100,
                  opacity: 0,
                  duration: 0.42,
                  stagger: 0.045,
                  ease: GSAP_EASE,
                  clearProps: 'transform,opacity',
                });
              },
            });
          });

          const chips = containerRef.current?.querySelectorAll('[data-cite-chip]');
          if (chips && chips.length > 0) {
            gsap.fromTo(
              chips,
              { opacity: 0, y: 3 },
              {
                opacity: 1,
                y: 0,
                duration: 0.22,
                stagger: 0.07,
                delay: 0.18,
                ease: GSAP_EASE,
                clearProps: 'transform,opacity',
              }
            );
          }
        }

        // 4. Contention or citations tab: clean staggered entrance
        const subItems = containerRef.current?.querySelectorAll('[data-sub-item]');
        if (subItems && subItems.length > 0) {
          gsap.fromTo(
            subItems,
            { opacity: 0, y: 6 },
            {
              opacity: 1,
              y: 0,
              duration: 0.28,
              stagger: 0.06,
              ease: GSAP_EASE,
              clearProps: 'transform,opacity',
            }
          );
        }

        return () => {
          cancelled = true;
          split?.revert();
        };
      });
    },
    { scope: containerRef, dependencies: [runCount] }
  );

  const handleTabChange = (tab: PreviewTab) => {
    if (tab === activeTab) return;
    const indicator = containerRef.current?.querySelector(
      '[data-flip-id="hero-tab-indicator"]'
    );
    if (indicator) {
      flipStateRef.current = Flip.getState(indicator);
    }
    setActiveTab(tab);
  };

  const handleSelectQuery = (nextKey: QueryKey) => {
    if (nextKey === queryKey) return;
    setQueryKey(nextKey);
    setRunCount((c) => c + 1);
  };

  const handleRerun = () => {
    setRunCount((c) => c + 1);
  };

  return (
    <div
      ref={containerRef}
      className="w-full text-left rounded-xl border border-border/80 bg-card/80 shadow-[0_8px_24px_rgba(43,37,33,0.06)] overflow-hidden font-sans"
    >
      {/* Top Ledger Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 px-5 sm:px-6 py-3.5 bg-background/70 border-b border-border/70">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="text-xs font-mono text-muted-foreground">
            Agoncillo Engine · Verified Historian Archive
          </div>

          <div
            role="group"
            aria-label="Sample inquiries"
            className="flex items-center gap-1 rounded-md border border-border/70 bg-card/60 p-0.5"
          >
            {QUERY_KEYS.map((key) => {
              const selected = key === queryKey;
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => handleSelectQuery(key)}
                  className={`px-2 py-0.5 rounded text-[11px] font-mono tabular-nums transition-colors duration-150 cursor-pointer ${
                    selected
                      ? 'bg-background text-foreground shadow-2xs border border-border/70'
                      : 'text-muted-foreground hover:text-foreground border border-transparent'
                  }`}
                >
                  {QUERIES[key].label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2 bg-background border border-border/80 rounded-lg px-3 py-1.5 flex-1 md:max-w-md min-w-0">
          <HugeiconsIcon icon={Search01Icon} size={15} className="text-muted-foreground shrink-0" />
          <span className="text-xs text-foreground font-serif italic truncate">
            &ldquo;{currentQuery.question}&rdquo;
          </span>
          <button
            type="button"
            onClick={handleRerun}
            className="ml-auto shrink-0 text-xs font-sans font-medium text-foreground bg-card border border-border hover:border-foreground/40 px-2.5 py-1 rounded-md transition-colors duration-150 cursor-pointer active:scale-[0.98]"
          >
            Re-run
          </button>
        </div>
      </div>

      {/* Tabs with GSAP Flip Underline */}
      <div
        role="tablist"
        aria-label="Archival inquiry views"
        className="flex items-center border-b border-border/70 bg-background/40 px-3 sm:px-6 overflow-x-auto"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              data-tab-id={tab.id}
              onClick={() => handleTabChange(tab.id)}
              className={`relative flex items-center gap-2 py-3.5 px-3 sm:px-4 text-sm font-sans whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                isActive
                  ? 'text-foreground font-medium'
                  : 'text-muted-foreground font-normal hover:text-foreground'
              }`}
            >
              <HugeiconsIcon
                icon={tab.icon}
                size={16}
                className={isActive ? 'text-primary' : 'text-muted-foreground'}
              />
              <span>{tab.label}</span>
              {isActive && (
                <span
                  data-flip-id="hero-tab-indicator"
                  aria-hidden="true"
                  className="absolute inset-x-3 sm:inset-x-4 bottom-0 h-[1.5px] bg-primary"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Content Panel */}
      <div ref={panelRef} className="relative p-5 sm:p-7 min-h-[228px] bg-background/30">
        <div
          data-sweep-bar
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px] bg-primary origin-left opacity-0"
        />

        {activeTab === 'consensus' ? (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border/50">
              <div className="flex items-center gap-2 text-xs font-sans text-muted-foreground">
                <HugeiconsIcon icon={Shield01Icon} size={15} className="text-primary shrink-0" />
                <span>{currentQuery.sourceSummary}</span>
              </div>
              <span
                data-threshold-val
                className="text-xs font-mono tabular-nums text-muted-foreground"
              >
                Threshold ≥ 0.75
              </span>
            </div>

            <p
              key={`${queryKey}-${runCount}`}
              data-synthesis-body
              className="font-serif text-sm sm:text-[15px] text-foreground leading-[1.75] max-w-4xl"
            >
              <SynthesisBody queryKey={queryKey} />
            </p>

            <div className="pt-4 border-t border-border/50 text-xs font-sans text-muted-foreground leading-relaxed">
              <span className="font-medium text-foreground">Agoncillo grounding:</span>{' '}
              {currentQuery.footnote}
            </div>
          </div>
        ) : activeTab === 'contention' ? (
          <div className="space-y-4">
            <p className="text-xs font-sans text-muted-foreground">
              Competing positions documented across published historian literature
            </p>

            <div
              key={`${queryKey}-${runCount}`}
              className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-border/60 border border-border/60 rounded-lg bg-card/60"
            >
              {currentQuery.contention.map((side) => (
                <div key={side.title} data-sub-item className="p-5 flex flex-col gap-3">
                  <div className="flex items-center gap-2">
                    <span className={`w-1.5 h-1.5 rounded-full ${side.dotClass} shrink-0`} />
                    <h4 className="font-heading text-base font-medium text-foreground">
                      {side.title}
                    </h4>
                  </div>
                  <p className="text-sm font-sans text-muted-foreground leading-relaxed flex-1">
                    {side.body}
                  </p>
                  <div className="pt-3 border-t border-border/50 text-xs font-mono text-muted-foreground">
                    {side.authors}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs font-sans text-muted-foreground">
              Sample documented works referenced in this inquiry
            </p>

            <div
              key={`${queryKey}-${runCount}`}
              className="divide-y divide-border/60 border-y border-border/60"
            >
              {currentQuery.citations.map((cite) => (
                <div
                  key={cite.author}
                  data-sub-item
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-sans font-medium text-foreground">
                      {cite.author}{' '}
                      <span className="font-mono font-normal text-xs text-muted-foreground tabular-nums">
                        ({cite.year})
                      </span>
                    </div>
                    <div className="font-serif text-xs sm:text-sm text-muted-foreground">
                      <em>{cite.title}</em> — {cite.publisher}
                    </div>
                  </div>
                  <span className="font-mono text-xs text-primary tabular-nums shrink-0 sm:text-right">
                    {cite.pages}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Quiet Footer Strip */}
      <div className="px-5 sm:px-6 py-3 bg-background/60 border-t border-border/60 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>{currentQuery.previewNote}</span>
        <Link
          href="/explore"
          className="inline-flex items-center gap-1.5 font-sans font-medium text-foreground hover:text-primary transition-colors duration-150"
        >
          <span>Open full archive</span>
          <HugeiconsIcon icon={ArrowRight01Icon} size={14} />
        </Link>
      </div>
    </div>
  );
}
