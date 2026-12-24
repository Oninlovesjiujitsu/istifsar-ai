'use client';

import { useState, useRef, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowRight01Icon,
  BalanceScaleIcon,
  BookOpen01Icon,
  UserIcon,
} from '@hugeicons/core-free-icons';
import ContentionGraph from '@/src/features/chat/components/ContentionGraph';
import {
  gsap,
  useGSAP,
  Flip,
  GSAP_EASE,
  MOTION_QUERY,
  createScrollMaskedHeading,
  getArchiveScroller,
} from '@/src/lib/gsap';
import type { ContentionClaim, ContentionMeta } from '@/src/types/contention';

type Props = {
  contentions: ContentionMeta[];
};

const emptySubscribe = () => () => {};

function subscribeMobile(callback: () => void) {
  const mql = window.matchMedia('(max-width: 1023px)');
  mql.addEventListener('change', callback);
  return () => mql.removeEventListener('change', callback);
}

function getMobileSnapshot() {
  return window.matchMedia('(max-width: 1023px)').matches;
}

export default function ContentionExplorer({ contentions }: Props) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const isMobile = useSyncExternalStore(
    subscribeMobile,
    getMobileSnapshot,
    () => false
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedDocByContention, setSelectedDocByContention] = useState<
    Record<string, string>
  >({});

  const sectionRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const inspectorBodyRef = useRef<HTMLDivElement>(null);
  const tabFlipRef = useRef<ReturnType<typeof Flip.getState> | null>(null);
  const hasMountedTabFlip = useRef(false);

  const activeContention = contentions[activeIndex] ?? contentions[0] ?? null;

  const selectedClaim: ContentionClaim | null = activeContention
    ? activeContention.claims.find(
        (c) => c.documentId === selectedDocByContention[activeContention.contentionId]
      ) ??
      activeContention.claims[0] ??
      null
    : null;

  const handleSelectClaim = (claim: ContentionClaim | null) => {
    if (!activeContention || !claim) return;
    setSelectedDocByContention((prev) => ({
      ...prev,
      [activeContention.contentionId]: claim.documentId,
    }));
  };

  // Scroll-triggered section entrance bound to ArchiveLayout scroller
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      const scroller = getArchiveScroller();

      mm.add(MOTION_QUERY, () => {
        const revertHeading = createScrollMaskedHeading(
          headingRef.current,
          sectionRef.current,
          scroller
        );

        gsap.from('[data-contention-reveal]', {
          y: 12,
          opacity: 0,
          duration: 0.45,
          stagger: 0.06,
          ease: GSAP_EASE,
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: sectionRef.current,
            scroller,
            start: 'top 84%',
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

  // Flip indicator transition for contention topic tabs
  useGSAP(
    () => {
      if (!hasMountedTabFlip.current) {
        hasMountedTabFlip.current = true;
        return;
      }

      const mm = gsap.matchMedia();
      mm.add(MOTION_QUERY, () => {
        if (tabFlipRef.current) {
          Flip.from(tabFlipRef.current, {
            duration: 0.24,
            ease: GSAP_EASE,
            targets: '[data-flip-id="contention-topic-pill"]',
          });
          tabFlipRef.current = null;
        }
      });

      return () => {
        tabFlipRef.current = null;
      };
    },
    { scope: sectionRef, dependencies: [activeIndex] }
  );

  // Crisp inspector cross-fade when selected scholar claim changes
  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_QUERY, () => {
        if (!inspectorBodyRef.current) return;
        gsap.fromTo(
          inspectorBodyRef.current,
          { y: 6, opacity: 0 },
          {
            y: 0,
            opacity: 1,
            duration: 0.24,
            ease: GSAP_EASE,
            clearProps: 'transform,opacity',
          }
        );
      });
    },
    { scope: sectionRef, dependencies: [selectedClaim?.documentId, activeIndex] }
  );

  const handleTopicSelect = (idx: number) => {
    if (idx === activeIndex) return;
    const pill = sectionRef.current?.querySelector(
      '[data-flip-id="contention-topic-pill"]'
    );
    if (pill) {
      tabFlipRef.current = Flip.getState(pill);
    }
    setActiveIndex(idx);
  };

  const activeTopicLabel = activeContention?.topic ?? activeContention?.title ?? '';
  const chatPrompt = activeContention
    ? `Analyze the competing scholarly arguments regarding "${activeTopicLabel}" across the indexed sources.`
    : '';

  return (
    <section
      id="contention-map"
      ref={sectionRef}
      className="flex flex-col mb-16 sm:mb-20"
    >
      {/* Section Header */}
      <header className="mb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p
            data-contention-reveal
            className="text-xs font-mono text-muted-foreground mb-2 tabular-nums"
          >
            § 01 · Historiographical Debates
          </p>
          <h2
            ref={headingRef}
            className="font-heading font-normal text-2xl sm:text-3xl text-foreground tracking-[-0.015em] leading-[1.18]"
          >
            The Contention Map
          </h2>
          <p
            data-contention-reveal
            className="mt-2 font-sans text-sm sm:text-base text-muted-foreground leading-relaxed"
          >
            Inspect documented points where historians diverge. Select a debate topic and click any scholar node to examine their claim and cited text.
          </p>
        </div>

        {activeContention && (
          <div
            data-contention-reveal
            className="shrink-0 flex items-center gap-2 text-xs font-mono text-muted-foreground tabular-nums"
          >
            <span className="inline-block w-2 h-2 rounded-full bg-primary" aria-hidden="true" />
            <span>
              {contentions.length} {contentions.length === 1 ? 'active debate' : 'active debates'}
            </span>
          </div>
        )}
      </header>

      {/* Topic Switcher Tabs (GSAP Flip active pill) */}
      {contentions.length > 1 && (
        <div
          data-contention-reveal
          role="tablist"
          aria-label="Active historical debates"
          className="mb-5 flex flex-wrap items-center gap-1.5 rounded-xl border border-border bg-card p-1.5"
        >
          {contentions.map((c, idx) => {
            const isActive = idx === activeIndex;
            const label = c.topic || c.title;
            return (
              <button
                key={c.contentionId}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleTopicSelect(idx)}
                className={`relative px-3.5 py-2 rounded-lg text-xs font-sans font-medium transition-colors cursor-pointer max-w-full sm:max-w-[260px] truncate ${
                  isActive
                    ? 'text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {isActive && (
                  <span
                    data-flip-id="contention-topic-pill"
                    aria-hidden="true"
                    className="absolute inset-0 rounded-lg bg-primary shadow-xs"
                  />
                )}
                <span className="relative z-10 flex items-center gap-2 truncate">
                  <span className="font-mono text-[10px] opacity-75 tabular-nums">
                    0{idx + 1}
                  </span>
                  <span className="truncate">{label}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Main Archival Contention Stage */}
      <div
        data-contention-reveal
        className="w-full rounded-xl border border-border bg-card overflow-hidden shadow-xs"
      >
        {activeContention ? (
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Left: Interactive Focused Graph Canvas */}
            <div className="lg:col-span-7 xl:col-span-8 flex flex-col border-b lg:border-b-0 lg:border-r border-border">
              {/* Top Stage Bar */}
              <div className="px-4 sm:px-5 py-3 border-b border-border bg-background/60 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <HugeiconsIcon
                    icon={BalanceScaleIcon}
                    size={15}
                    className="text-primary shrink-0"
                  />
                  <span className="font-heading text-sm font-medium text-foreground truncate">
                    {activeTopicLabel}
                  </span>
                </div>
                <span className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">
                  {activeContention.claims.length}{' '}
                  {activeContention.claims.length === 1 ? 'position' : 'positions'}
                </span>
              </div>

              {/* Graph Viewport (scroll-zoom disabled to prevent scroll-jacking) */}
              <div className="relative w-full h-[420px] lg:h-[490px] bg-card/30">
                {mounted ? (
                  <ContentionGraph
                    key={activeContention.contentionId}
                    contentions={[activeContention]}
                    layout="horizontal"
                    interactive={true}
                    isMobile={isMobile}
                    zoomOnScroll={false}
                    panOnScroll={false}
                    selectedDocumentId={selectedClaim?.documentId ?? null}
                    onSelectClaim={handleSelectClaim}
                    hideInlineTooltip={true}
                    showControls={true}
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-3 text-muted-foreground">
                    <div className="w-12 h-12 rounded-xl border border-border bg-background/80 flex items-center justify-center">
                      <HugeiconsIcon icon={BalanceScaleIcon} size={20} className="text-primary/60" />
                    </div>
                    <span className="text-xs font-mono">Mapping scholarly positions...</span>
                  </div>
                )}
              </div>

              {/* Bottom Legend Bar */}
              <div className="px-4 sm:px-5 py-2.5 border-t border-border bg-background/60 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-[11px] font-mono text-muted-foreground">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="w-5 border-t-2 border-dashed border-[#d4af37]"
                      aria-hidden="true"
                    />
                    <span>Scholar stance</span>
                  </span>
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="w-5 border-t-2 border-dashed border-red-500/80"
                      aria-hidden="true"
                    />
                    <span>Documented conflict</span>
                  </span>
                </div>
                <span className="hidden sm:inline">
                  Click any scholar node to inspect claim
                </span>
              </div>
            </div>

            {/* Right: Archival Claim Inspector Panel */}
            <aside className="lg:col-span-5 xl:col-span-4 flex flex-col justify-between bg-background/40">
              <div className="p-5 sm:p-6 flex-1 flex flex-col">
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-border/80">
                  <span className="text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
                    Claim Inspector
                  </span>
                  <span className="rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-primary border border-primary/20">
                    {activeContention.status}
                  </span>
                </div>

                {activeContention.description && (
                  <p className="mt-3 text-xs font-sans text-muted-foreground leading-relaxed">
                    {activeContention.description}
                  </p>
                )}

                {/* Participating Scholars Quick Selector */}
                {activeContention.claims.length > 0 && (
                  <div className="mt-4">
                    <span className="block text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-2">
                      Scholars in debate
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {activeContention.claims.map((claim) => {
                        const isSelected = selectedClaim?.documentId === claim.documentId;
                        return (
                          <button
                            key={claim.documentId}
                            type="button"
                            onClick={() => handleSelectClaim(claim)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-sans border transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-primary text-primary-foreground border-primary'
                                : 'bg-card text-foreground border-border hover:border-primary/45'
                            }`}
                          >
                            <HugeiconsIcon icon={UserIcon} size={12} />
                            <span className="truncate max-w-[150px]">{claim.scholarName}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Selected Claim Detail */}
                <div
                  ref={inspectorBodyRef}
                  className="mt-5 flex-1 flex flex-col"
                >
                  {selectedClaim ? (
                    <div className="rounded-lg border border-border bg-card p-4 space-y-3">
                      <div>
                        <p className="text-[11px] font-mono text-primary">
                          {selectedClaim.scholarName}
                        </p>
                        <h3 className="mt-1 font-heading text-base font-medium text-foreground leading-snug">
                          {selectedClaim.argumentHeadline}
                        </h3>
                      </div>

                      <blockquote className="font-serif italic text-xs sm:text-[13px] text-foreground/85 leading-relaxed pl-3 border-l-2 border-primary/45">
                        &ldquo;{selectedClaim.claim}&rdquo;
                      </blockquote>

                      {selectedClaim.excerpt && (
                        <div className="pt-2 border-t border-border/60">
                          <span className="block text-[10px] font-mono uppercase tracking-wider text-muted-foreground mb-1">
                            Source Excerpt
                          </span>
                          <p className="text-xs font-sans text-muted-foreground leading-relaxed line-clamp-4">
                            {selectedClaim.excerpt}
                          </p>
                        </div>
                      )}

                      <div className="pt-2 border-t border-border/60 flex items-center gap-2 text-[11px] font-sans text-muted-foreground">
                        <HugeiconsIcon
                          icon={BookOpen01Icon}
                          size={13}
                          className="text-primary shrink-0"
                        />
                        <span className="truncate" title={selectedClaim.documentTitle}>
                          {selectedClaim.documentTitle}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-lg border border-dashed border-border p-5 text-center text-xs font-sans text-muted-foreground">
                      Select a scholar node on the map to read their position and source attribution.
                    </div>
                  )}
                </div>
              </div>

              {/* Inspector Footer CTA */}
              <div className="p-4 sm:px-6 border-t border-border bg-card/60">
                <Link
                  href={`/explore/new?q=${encodeURIComponent(chatPrompt)}`}
                  className="group w-full inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-primary text-primary-foreground text-xs font-sans font-medium hover:bg-foreground transition-colors duration-150"
                >
                  <span>Investigate this debate in AI Chat</span>
                  <HugeiconsIcon
                    icon={ArrowRight01Icon}
                    size={14}
                    className="transition-transform duration-150 group-hover:translate-x-0.5"
                  />
                </Link>
              </div>
            </aside>
          </div>
        ) : (
          <div className="h-[340px] w-full flex flex-col items-center justify-center p-8 text-center bg-background/40">
            <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-4 border border-primary/20">
              <HugeiconsIcon icon={BalanceScaleIcon} size={22} className="text-primary" />
            </div>
            <h3 className="text-lg font-heading text-foreground mb-1.5">
              No Active Contentions
            </h3>
            <p className="text-muted-foreground font-sans text-sm max-w-sm">
              The archive currently holds scholarly consensus across indexed topics. Check back when new disputes are logged.
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
