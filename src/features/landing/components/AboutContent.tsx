'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { HugeiconsIcon } from '@hugeicons/react';
import {
  ArrowRight01Icon,
  ArrowUpRight01Icon,
  BookOpen02Icon,
} from '@hugeicons/core-free-icons';
import {
  gsap,
  useGSAP,
  SplitText,
  GSAP_EASE,
  GSAP_DURATION,
  MOTION_QUERY,
} from '@/src/lib/gsap';

type BibliographyEntry = {
  refId: string;
  kind: string;
  domain: string;
  title: string;
  author: string;
  url: string;
  roleNote: string;
  personalNote?: readonly string[];
};

const BIBLIOGRAPHY: BibliographyEntry[] = [
  {
    refId: 'Ref. 01',
    kind: 'Book',
    domain: 'manning.com',
    title: 'A Simple Guide to Retrieval Augmented Generation',
    author: 'Abhinav Kimothi — Manning Publications',
    url: 'https://www.manning.com/books/a-simple-guide-to-retrieval-augmented-generation',
    roleNote:
      'Foundational text on embeddings, vector indexing, and baseline Retrieval-Augmented Generation pipelines.',
    personalNote: [
      'I had this project in mind since 2025. However, I had no iota of an idea what a RAG system is about. Thus, I decided to buy this book and embarked on the journey in exploring RAG systems and architectures. From this book, I learned the very basics and foundation of a RAG architecture—i.e., vector-based.',
      'In a nutshell, this book proved to be fruitful. It is indeed the fruit of labor and thought.',
    ],
  },
  {
    refId: 'Ref. 02',
    kind: 'Article',
    domain: 'neo4j.com',
    title: 'What Is GraphRAG?',
    author: 'Neo4j GenAI Blog',
    url: 'https://neo4j.com/blog/genai/what-is-graphrag/',
    roleNote:
      'Conceptual blueprint for pairing knowledge graphs with vector similarity to preserve multi-hop historical relationships and scholar contentions—adapted in Istifsar via PostgreSQL recursive CTEs, pgvector, and Reciprocal Rank Fusion gated at ≥ 0.75.',
  },
  {
    refId: 'Ref. 03',
    kind: 'Documentation',
    domain: 'langchain.com',
    title: 'LangGraph',
    author: 'LangChain',
    url: 'https://www.langchain.com/langgraph',
    roleNote:
      'Architectural reference for stateful, multi-step retrieval and controlled agentic reasoning workflows.',
  },
  {
    refId: 'Ref. 04',
    kind: 'Documentation',
    domain: 'microsoft.com',
    title: 'Microsoft GraphRAG',
    author: 'Microsoft',
    url: 'https://microsoft.github.io/graphrag/',
    roleNote:
      'Microsoft GraphRAG is a modular retrieval-augmented generation (RAG) system from Microsoft Research that builds LLM-generated knowledge graphs and hierarchical community summaries over text corpora so AI can answer both holistic ("big-picture") and relationship-heavy questions'
  },
];

export default function AboutContent() {
  const containerRef = useRef<HTMLDivElement>(null);
  const headlineRef = useRef<HTMLHeadingElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add(MOTION_QUERY, () => {
        let split: SplitText | undefined;
        let cancelled = false;

        document.fonts.ready.then(() => {
          if (cancelled || !headlineRef.current) return;

          split = SplitText.create(headlineRef.current, {
            type: 'lines',
            mask: 'lines',
            linesClass: 'pb-1 -mb-1',
            autoSplit: true,
            onSplit(self) {
              return gsap.from(self.lines, {
                yPercent: 105,
                opacity: 0,
                duration: GSAP_DURATION.reveal,
                stagger: 0.06,
                ease: GSAP_EASE,
                clearProps: 'transform,opacity',
              });
            },
          });
        });

        gsap.from('[data-about-rule]', {
          scaleX: 0,
          transformOrigin: 'left center',
          duration: GSAP_DURATION.reveal,
          delay: 0.1,
          ease: GSAP_EASE,
        });

        gsap.from('[data-about-enter]', {
          y: 10,
          opacity: 0,
          duration: 0.45,
          stagger: 0.06,
          delay: 0.08,
          ease: GSAP_EASE,
          clearProps: 'transform,opacity',
        });

        gsap.from('[data-bib-item]', {
          y: 10,
          opacity: 0,
          duration: 0.45,
          stagger: 0.08,
          delay: 0.18,
          ease: GSAP_EASE,
          clearProps: 'transform,opacity',
        });

        return () => {
          cancelled = true;
          split?.revert();
        };
      });
    },
    { scope: containerRef }
  );

  return (
    <div
      ref={containerRef}
      className="max-w-4xl mx-auto px-6 pt-28 sm:pt-36 pb-20 sm:pb-28"
    >
      {/* Monograph Header */}
      <header className="max-w-2xl">
        <p
          data-about-enter
          className="text-xs font-mono text-muted-foreground mb-4 tabular-nums"
        >
          § 00 · Colophon &amp; architectural references
        </p>

        <h1
          ref={headlineRef}
          className="font-heading font-normal text-4xl sm:text-5xl text-foreground tracking-[-0.02em] leading-[1.12] mb-4"
        >
          Origins and architectural references
        </h1>

        <p
          data-about-enter
          className="font-sans text-base sm:text-lg text-muted-foreground leading-relaxed"
        >
          How Istifsar AI grew from a 2025 study of foundational vector retrieval into a citation-grounded Graph RAG archive for Philippine historiography.
        </p>
      </header>

      <div data-about-rule className="mt-10 h-px bg-border/80 w-full" />

      {/* Annotated Technical Bibliography */}
      <section aria-labelledby="bibliography-heading">
        <h2 id="bibliography-heading" className="sr-only">
          Annotated technical bibliography
        </h2>

        <ol className="divide-y divide-border/70 border-b border-border/80">
          {BIBLIOGRAPHY.map((entry) => (
            <li key={entry.refId} data-bib-item className="py-8 sm:py-10">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-xs font-mono text-muted-foreground tabular-nums">
                <span>
                  {entry.refId} · {entry.kind}
                </span>
                <span>{entry.domain}</span>
              </div>

              <a
                href={entry.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex items-baseline gap-2 text-foreground hover:text-primary transition-colors duration-150"
              >
                <h3 className="font-heading font-medium text-xl sm:text-2xl leading-snug">
                  {entry.kind === 'Book' ? <em>{entry.title}</em> : entry.title}
                </h3>
                <HugeiconsIcon
                  icon={ArrowUpRight01Icon}
                  size={15}
                  className="text-muted-foreground group-hover:text-primary transition-colors duration-150 shrink-0 translate-y-px"
                />
              </a>

              <p className="mt-1 text-xs font-mono text-muted-foreground">
                {entry.author}
              </p>

              <p className="mt-3 text-sm sm:text-[15px] font-sans text-muted-foreground leading-relaxed max-w-2xl">
                {entry.roleNote}
              </p>

              <a
                href={entry.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-block text-xs font-mono text-primary/90 hover:text-primary underline underline-offset-4 decoration-border hover:decoration-primary transition-colors duration-150 break-all"
              >
                {entry.url}
              </a>

              {entry.personalNote && (
                <blockquote className="mt-6 rounded-r-lg border-l-2 border-primary/60 bg-card/70 px-5 sm:px-6 py-4 sm:py-5">
                  <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground mb-3">
                    <HugeiconsIcon
                      icon={BookOpen02Icon}
                      size={14}
                      className="text-primary shrink-0"
                    />
                    <span>Personal note on this book</span>
                  </div>
                  <div className="space-y-3 font-serif text-sm sm:text-[15px] text-foreground leading-[1.75]">
                    {entry.personalNote.map((paragraph, i) => (
                      <p key={i}>{paragraph}</p>
                    ))}
                  </div>
                </blockquote>
              )}
            </li>
          ))}
        </ol>
      </section>

      {/* Bottom Return Strip */}
      <div
        data-about-enter
        className="mt-12 flex flex-wrap items-center justify-between gap-4"
      >
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-sans text-muted-foreground hover:text-foreground transition-colors duration-150"
        >
          <HugeiconsIcon
            icon={ArrowRight01Icon}
            size={15}
            className="rotate-180 shrink-0"
          />
          <span>Return to overview</span>
        </Link>

        <Link
          href="/explore"
          className="inline-flex items-center justify-center gap-2 h-11 px-5 rounded-lg bg-primary text-primary-foreground text-sm font-sans font-medium hover:bg-foreground transition-colors duration-150 active:scale-[0.98]"
        >
          <span>Explore archives</span>
          <HugeiconsIcon icon={ArrowRight01Icon} size={16} />
        </Link>
      </div>
    </div>
  );
}
