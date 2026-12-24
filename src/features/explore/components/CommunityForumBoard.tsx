'use client';

import React, { useState, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  Add01Icon,
  ArrowRight01Icon,
  ArrowUp01Icon,
  Cancel01Icon,
  Comment01Icon,
  Search01Icon,
  FilterHorizontalIcon,
  LockIcon,
} from '@hugeicons/core-free-icons';
import {
  gsap,
  useGSAP,
  Flip,
  GSAP_EASE,
  GSAP_DURATION,
  MOTION_QUERY,
  createScrollMaskedHeading,
  getArchiveScroller,
} from '@/src/lib/gsap';
import CreateRequestModal from './CreateRequestModal';
import RequestDetailModal from './RequestDetailModal';
import { toggleUpvoteAction } from '../actions/gapActions';

export type ExtendedArchiveGap = {
  id: string;
  title: string | null;
  query_text: string;
  description: string | null;
  status: string;
  source_type: string;
  upvote_count: number;
  comment_count: number;
  era: string | null;
  geography: string | null;
  subject: string | null;
  created_at: string;
  user_id: string | null;
  author?: {
    username: string;
    display_name: string;
    avatar_url: string | null;
    role?: string;
  } | null;
  hasUpvoted?: boolean;
};

type FilterTab = 'top' | 'recent' | 'open';

const FILTER_TABS: { id: FilterTab; label: string }[] = [
  { id: 'top', label: 'Top Voted' },
  { id: 'recent', label: 'Most Recent' },
  { id: 'open', label: 'Open Only' },
];

type Props = {
  inquiries: ExtendedArchiveGap[];
  isAuthenticated: boolean;
};

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function getStatusBadgeClasses(status: string): string {
  if (status === 'resolved') {
    return 'bg-sage/15 text-sage border border-sage/30';
  }
  if (status === 'investigating') {
    return 'bg-amber-700/10 text-amber-800 border border-amber-700/25';
  }
  return 'bg-primary/10 text-primary border border-primary/20';
}

export default function CommunityForumBoard({ inquiries, isAuthenticated }: Props) {
  const router = useRouter();
  const [overrides, setOverrides] = useState<
    Record<
      string,
      { hasUpvoted?: boolean; upvote_count?: number; comment_count?: number }
    >
  >({});
  const [filter, setFilter] = useState<FilterTab>('top');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState(false);

  const sectionRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const tabFlipRef = useRef<ReturnType<typeof Flip.getState> | null>(null);
  const cardFlipRef = useRef<ReturnType<typeof Flip.getState> | null>(null);
  const hasMountedFlip = useRef(false);

  // Merge server-fresh inquiries with optimistic client overrides
  const items = useMemo<ExtendedArchiveGap[]>(
    () =>
      inquiries.map((item) => {
        const patch = overrides[item.id];
        return patch ? { ...item, ...patch } : item;
      }),
    [inquiries, overrides]
  );

  const selectedRequest = useMemo(
    () => (selectedRequestId ? items.find((i) => i.id === selectedRequestId) ?? null : null),
    [items, selectedRequestId]
  );

  // Extract top unique AI-classified tags for quick filtering
  const availableTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of items) {
      for (const raw of [item.era, item.geography, item.subject]) {
        const tag = raw?.trim();
        if (tag) {
          counts.set(tag, (counts.get(tag) ?? 0) + 1);
        }
      }
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 10)
      .map(([tag]) => tag);
  }, [items]);

  // Filter & Sort Logic (Open Only genuinely filters status === 'open')
  const visibleItems = useMemo(() => {
    const normalizedSearch = searchQuery.trim().toLowerCase();

    const filtered = items.filter((item) => {
      if (filter === 'open' && item.status !== 'open') {
        return false;
      }

      if (selectedTag) {
        const itemTags = [item.era, item.geography, item.subject]
          .filter(Boolean)
          .map((t) => t!.trim().toLowerCase());
        if (!itemTags.includes(selectedTag.toLowerCase())) {
          return false;
        }
      }

      if (normalizedSearch) {
        const haystack = [
          item.title,
          item.query_text,
          item.description,
          item.era,
          item.geography,
          item.subject,
          item.author?.display_name,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(normalizedSearch)) {
          return false;
        }
      }

      return true;
    });

    return filtered.sort((a, b) => {
      if (filter === 'recent') {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
      return (
        b.upvote_count - a.upvote_count ||
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    });
  }, [items, filter, selectedTag, searchQuery]);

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

        gsap.from('[data-forum-rule]', {
          scaleX: 0,
          transformOrigin: 'left center',
          duration: GSAP_DURATION.reveal,
          ease: GSAP_EASE,
          scrollTrigger: {
            trigger: sectionRef.current,
            scroller,
            start: 'top 86%',
            once: true,
          },
        });

        gsap.from('[data-forum-reveal]', {
          y: 12,
          opacity: 0,
          duration: 0.42,
          stagger: 0.05,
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

  // Flip transitions for sort tabs & filtered card grid
  useGSAP(
    () => {
      if (!hasMountedFlip.current) {
        hasMountedFlip.current = true;
        return;
      }

      const mm = gsap.matchMedia();

      mm.add(MOTION_QUERY, () => {
        if (tabFlipRef.current) {
          Flip.from(tabFlipRef.current, {
            duration: 0.24,
            ease: GSAP_EASE,
            targets: '[data-flip-id="forum-sort-pill"]',
          });
          tabFlipRef.current = null;
        }

        if (cardFlipRef.current) {
          Flip.from(cardFlipRef.current, {
            duration: 0.34,
            ease: GSAP_EASE,
            stagger: 0.02,
            simple: true,
            clearProps: 'transform,opacity',
            targets: '[data-inquiry-card]',
            onEnter: (elements) =>
              gsap.fromTo(
                elements,
                { opacity: 0, y: 10 },
                {
                  opacity: 1,
                  y: 0,
                  duration: 0.26,
                  stagger: 0.03,
                  ease: GSAP_EASE,
                  clearProps: 'transform,opacity',
                }
              ),
          });
          cardFlipRef.current = null;
        }
      });

      return () => {
        tabFlipRef.current = null;
        cardFlipRef.current = null;
      };
    },
    { scope: sectionRef, dependencies: [filter, selectedTag, searchQuery] }
  );

  const captureCardState = () => {
    const cards = sectionRef.current?.querySelectorAll('[data-inquiry-card]');
    if (cards && cards.length > 0) {
      cardFlipRef.current = Flip.getState(cards);
    }
  };

  const handleFilterChange = (nextFilter: FilterTab) => {
    if (nextFilter === filter) return;
    const pill = sectionRef.current?.querySelector('[data-flip-id="forum-sort-pill"]');
    if (pill) {
      tabFlipRef.current = Flip.getState(pill);
    }
    captureCardState();
    setFilter(nextFilter);
  };

  const handleTagToggle = (tag: string) => {
    captureCardState();
    setSelectedTag((prev) => (prev === tag ? null : tag));
  };

  const handleClearFilters = () => {
    captureCardState();
    setSearchQuery('');
    setSelectedTag(null);
    if (filter !== 'top') {
      const pill = sectionRef.current?.querySelector('[data-flip-id="forum-sort-pill"]');
      if (pill) tabFlipRef.current = Flip.getState(pill);
      setFilter('top');
    }
  };

  const handleCardUpvote = async (e: React.MouseEvent, gapId: string) => {
    e.stopPropagation();
    if (!isAuthenticated) {
      setAuthNotice(true);
      return;
    }

    if (typeof window !== 'undefined' && window.matchMedia(MOTION_QUERY).matches) {
      const btn = sectionRef.current?.querySelector(`[data-upvote-btn="${gapId}"]`);
      if (btn) {
        gsap.fromTo(
          btn,
          { scale: 0.9 },
          { scale: 1, duration: 0.26, ease: 'back.out(2.2)', clearProps: 'transform' }
        );
      }
    }

    const target = items.find((item) => item.id === gapId);
    if (!target) return;

    const prevUpvoted = !!target.hasUpvoted;
    const prevCount = target.upvote_count;
    const nextUpvoted = !prevUpvoted;
    const nextCount = nextUpvoted ? prevCount + 1 : Math.max(0, prevCount - 1);

    setOverrides((prev) => ({
      ...prev,
      [gapId]: {
        ...prev[gapId],
        hasUpvoted: nextUpvoted,
        upvote_count: nextCount,
      },
    }));

    const res = await toggleUpvoteAction(gapId);
    if (!res.success) {
      setOverrides((prev) => ({
        ...prev,
        [gapId]: {
          ...prev[gapId],
          hasUpvoted: prevUpvoted,
          upvote_count: prevCount,
        },
      }));
    }
  };

  const handleModalUpvoteToggle = (gapId: string, newUpvoted: boolean) => {
    const target = items.find((item) => item.id === gapId);
    if (!target) return;
    const newCount = newUpvoted
      ? target.upvote_count + 1
      : Math.max(0, target.upvote_count - 1);
    setOverrides((prev) => ({
      ...prev,
      [gapId]: {
        ...prev[gapId],
        hasUpvoted: newUpvoted,
        upvote_count: newCount,
      },
    }));
  };

  const handleCommentAdded = (gapId: string) => {
    const target = items.find((item) => item.id === gapId);
    if (!target) return;
    setOverrides((prev) => ({
      ...prev,
      [gapId]: {
        ...prev[gapId],
        comment_count: (target.comment_count ?? 0) + 1,
      },
    }));
  };

  const hasActiveFilters = Boolean(searchQuery.trim() || selectedTag || filter === 'open');

  return (
    <section
      id="community-board"
      ref={sectionRef}
      className="flex flex-col pb-12"
    >
      {/* Top Archival Hairline */}
      <div data-forum-rule className="h-px w-full bg-border mb-12 sm:mb-14" />

      {/* Section Header */}
      <header className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <p
            data-forum-reveal
            className="text-xs font-mono text-muted-foreground mb-2 tabular-nums"
          >
            § 02 · Community Research Board
          </p>
          <h2
            ref={headingRef}
            className="font-heading font-normal text-2xl sm:text-3xl text-foreground tracking-[-0.015em] leading-[1.18]"
          >
            Archival Inquiries & Requests
          </h2>
          <p
            data-forum-reveal
            className="mt-2 font-sans text-sm sm:text-base text-muted-foreground leading-relaxed"
          >
            Post and upvote missing primary sources or under-documented topics. High-signal requests guide verified historians on what to archive next.
          </p>
        </div>

        <button
          type="button"
          data-forum-reveal
          onClick={() => setIsCreateOpen(true)}
          className="shrink-0 inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-sans font-medium hover:bg-foreground transition-colors duration-150 active:scale-[0.98] cursor-pointer"
        >
          <HugeiconsIcon icon={Add01Icon} size={16} />
          <span>Post Request</span>
        </button>
      </header>

      {/* Controls Bar: Flip Sort Tabs + Live Search */}
      <div
        data-forum-reveal
        className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-border/80"
      >
        <div
          role="tablist"
          aria-label="Sort and filter community inquiries"
          className="inline-flex items-center gap-1 rounded-xl border border-border bg-card p-1 w-fit"
        >
          {FILTER_TABS.map((tab) => {
            const isActive = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleFilterChange(tab.id)}
                className={`relative px-3.5 py-1.5 rounded-lg text-xs font-sans font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {isActive && (
                  <span
                    data-flip-id="forum-sort-pill"
                    aria-hidden="true"
                    className="absolute inset-0 rounded-lg bg-primary shadow-xs"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 flex-1 md:max-w-sm">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
              <HugeiconsIcon icon={Search01Icon} size={14} />
            </span>
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                captureCardState();
                setSearchQuery(e.target.value);
              }}
              placeholder="Search inquiries, eras, or regions..."
              aria-label="Search archival inquiries"
              className="w-full h-9 rounded-lg border border-border bg-card pl-9 pr-8 text-xs font-sans text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:border-primary/60 focus:ring-2 focus:ring-primary/15 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  captureCardState();
                  setSearchQuery('');
                }}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <HugeiconsIcon icon={Cancel01Icon} size={13} />
              </button>
            )}
          </div>

          <span className="shrink-0 text-xs font-mono text-muted-foreground tabular-nums hidden sm:inline">
            {visibleItems.length}/{items.length}
          </span>
        </div>
      </div>

      {/* Dynamic Tag Filter Strip */}
      {availableTags.length > 0 && (
        <div
          data-forum-reveal
          className="mt-4 flex flex-wrap items-center gap-1.5"
        >
          <span className="inline-flex items-center gap-1 text-[11px] font-mono text-muted-foreground mr-1">
            <HugeiconsIcon icon={FilterHorizontalIcon} size={12} />
            <span>Tags:</span>
          </span>
          {availableTags.map((tag) => {
            const isSelected = selectedTag === tag;
            return (
              <button
                key={tag}
                type="button"
                onClick={() => handleTagToggle(tag)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-sans border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-card text-muted-foreground border-border hover:text-foreground hover:border-primary/40'
                }`}
              >
                {tag}
              </button>
            );
          })}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="ml-1 text-[11px] font-mono text-primary hover:underline cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      )}

      {/* Guest Upvote Sign-in Notice */}
      {authNotice && !isAuthenticated && (
        <div className="mt-4 rounded-lg border border-primary/30 bg-card px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs font-sans">
          <div className="flex items-center gap-2 text-foreground">
            <HugeiconsIcon icon={LockIcon} size={14} className="text-primary shrink-0" />
            <span>Sign in to upvote archival requests and leave research leads.</span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="font-medium text-primary hover:underline"
            >
              Sign in
            </Link>
            <button
              type="button"
              onClick={() => setAuthNotice(false)}
              aria-label="Dismiss notice"
              className="text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <HugeiconsIcon icon={Cancel01Icon} size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Cards Grid */}
      {visibleItems.length > 0 ? (
        <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {visibleItems.map((inquiry) => {
            const displayTitle = inquiry.title || inquiry.query_text;
            const tags = [inquiry.era, inquiry.geography, inquiry.subject].filter(
              (t): t is string => Boolean(t && t.trim())
            );

            return (
              <article
                key={inquiry.id}
                data-inquiry-card
                data-flip-id={`inquiry-card-${inquiry.id}`}
                onClick={() => setSelectedRequestId(inquiry.id)}
                className="group relative flex flex-col justify-between rounded-xl border border-border bg-card p-5 sm:p-6 transition-[border-color,box-shadow] duration-150 hover:border-primary/50 hover:shadow-sm cursor-pointer"
              >
                <div>
                  {/* Status + Date */}
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span
                      className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider ${getStatusBadgeClasses(
                        inquiry.status
                      )}`}
                    >
                      {inquiry.status}
                    </span>

                    <time
                      dateTime={inquiry.created_at}
                      className="text-[11px] font-mono text-muted-foreground tabular-nums"
                    >
                      {formatShortDate(inquiry.created_at)}
                    </time>
                  </div>

                  {/* Title */}
                  <h3 className="font-heading font-medium text-base sm:text-[17px] leading-snug text-foreground mb-2.5 line-clamp-3 group-hover:text-primary transition-colors">
                    {displayTitle}
                  </h3>

                  {/* Optional Description Excerpt */}
                  {inquiry.description && (
                    <p className="text-xs font-sans text-muted-foreground leading-relaxed line-clamp-2 mb-3.5">
                      {inquiry.description}
                    </p>
                  )}

                  {/* Clickable AI Tags */}
                  {tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {tags.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          title={`Filter by ${tag}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleTagToggle(tag);
                          }}
                          className={`rounded-md px-2 py-0.5 text-[10px] font-mono border transition-colors cursor-pointer ${
                            selectedTag === tag
                              ? 'bg-primary text-primary-foreground border-primary'
                              : 'bg-background/80 text-muted-foreground border-border/80 hover:border-primary/40 hover:text-foreground'
                          }`}
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Footer Controls */}
                <div className="mt-5 pt-3.5 border-t border-border/80 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-upvote-btn={inquiry.id}
                      onClick={(e) => handleCardUpvote(e, inquiry.id)}
                      aria-pressed={!!inquiry.hasUpvoted}
                      title={isAuthenticated ? 'Toggle upvote' : 'Sign in to upvote'}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono tabular-nums border transition-colors cursor-pointer ${
                        inquiry.hasUpvoted
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-background text-foreground border-border hover:border-primary/50'
                      }`}
                    >
                      <HugeiconsIcon icon={ArrowUp01Icon} size={13} />
                      <span>{inquiry.upvote_count}</span>
                    </button>

                    <span
                      className="inline-flex items-center gap-1 px-2 py-1 text-xs font-mono text-muted-foreground tabular-nums"
                      title={`${inquiry.comment_count} comments`}
                    >
                      <HugeiconsIcon icon={Comment01Icon} size={13} />
                      <span>{inquiry.comment_count}</span>
                    </span>
                  </div>

                  <div className="flex items-center gap-2 min-w-0">
                    {inquiry.author && (
                      <span className="text-[11px] font-sans text-muted-foreground truncate max-w-[100px] hidden sm:inline">
                        {inquiry.author.display_name}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 text-xs font-sans font-medium text-primary shrink-0">
                      <span>Inspect</span>
                      <HugeiconsIcon
                        icon={ArrowRight01Icon}
                        size={13}
                        className="transition-transform duration-150 group-hover:translate-x-0.5"
                      />
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="mt-6 rounded-xl border border-dashed border-border bg-card/50 py-14 px-6 text-center">
          <h3 className="text-lg font-heading text-foreground mb-1.5">
            {hasActiveFilters ? 'No Matching Inquiries' : 'No Inquiries Logged Yet'}
          </h3>
          <p className="text-muted-foreground font-sans text-sm max-w-sm mx-auto mb-5">
            {hasActiveFilters
              ? 'No archival requests match your active search or tag filter.'
              : 'Be the first to log a missing primary source or historical research question.'}
          </p>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={handleClearFilters}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-lg border border-border bg-card text-xs font-sans font-medium text-foreground hover:border-foreground/40 transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIsCreateOpen(true)}
              className="inline-flex items-center gap-2 h-10 px-4 rounded-lg bg-primary text-primary-foreground text-xs font-sans font-medium hover:bg-foreground transition-colors cursor-pointer"
            >
              <HugeiconsIcon icon={Add01Icon} size={15} />
              <span>Post Archival Request</span>
            </button>
          )}
        </div>
      )}

      {/* Modals */}
      <CreateRequestModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onSuccess={() => router.refresh()}
        isAuthenticated={isAuthenticated}
      />

      <RequestDetailModal
        request={selectedRequest}
        isOpen={!!selectedRequest}
        onClose={() => setSelectedRequestId(null)}
        isAuthenticated={isAuthenticated}
        onUpvoteToggle={handleModalUpvoteToggle}
        onCommentAdded={handleCommentAdded}
      />
    </section>
  );
}
