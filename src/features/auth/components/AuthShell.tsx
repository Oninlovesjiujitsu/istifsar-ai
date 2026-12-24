'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowLeft01Icon, QuillWrite01Icon } from '@hugeicons/core-free-icons';
import { gsap, useGSAP, GSAP_EASE, MOTION_QUERY } from '@/src/lib/gsap';

const SPECIMEN_CITATIONS = [
  {
    scholar: 'John N. Schumacher, S.J.',
    work: 'The Making of a Nation',
    pages: 'pp. 91–105',
    stance: 'Authenticity',
    summary:
      'Evaluates eyewitness affidavits from Fort Santiago alongside the 1935 archdiocesan archival text.',
  },
  {
    scholar: 'Ricardo R. Pascual',
    work: 'Rizal Beyond the Grave',
    pages: 'pp. 12–68',
    stance: 'Skeptical',
    summary:
      'Challenges calligraphic consistency and provenance gaps between 1896 testimony and the 1935 discovery.',
  },
] as const;

type Props = {
  mode: 'login' | 'signup' | 'forgot';
  formTitle: string;
  formSubtitle: string;
  children: React.ReactNode;
};

export default function AuthShell({
  mode,
  formTitle,
  formSubtitle,
  children,
}: Props) {
  const shellRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add(MOTION_QUERY, () => {
        const tl = gsap.timeline({ defaults: { ease: GSAP_EASE } });

        tl.fromTo(
          '[data-auth-margin-rule]',
          { drawSVG: '0%' },
          { drawSVG: '100%', duration: 0.45 },
          0
        ).from(
          '[data-auth-enter]',
          {
            y: 8,
            opacity: 0,
            duration: 0.4,
            stagger: 0.05,
            clearProps: 'transform,opacity',
          },
          0.04
        );

        return () => {
          tl.kill();
        };
      });
    },
    { scope: shellRef }
  );

  return (
    <div
      ref={shellRef}
      className="min-h-svh w-full grid grid-cols-1 lg:grid-cols-12 bg-background"
    >
      {/* Left Archival Folio Panel (Desktop) */}
      <aside className="relative hidden lg:flex lg:col-span-5 flex-col justify-between border-r border-border bg-card overflow-hidden">
        <div className="relative z-10 p-10 xl:p-12 flex flex-col gap-10">
          {/* Brand */}
          <Link
            href="/"
            className="inline-flex items-center gap-2 w-fit text-foreground hover:text-primary transition-colors duration-150"
          >
            <HugeiconsIcon
              icon={QuillWrite01Icon}
              size={18}
              className="text-primary shrink-0"
            />
            <span className="font-heading text-lg font-medium tracking-[-0.01em]">
              Istifsar AI
            </span>
          </Link>

          {/* Archival Folio Specimen (Product Moment) */}
          <div data-auth-enter className="relative pl-6">
            <svg
              viewBox="0 0 2 220"
              preserveAspectRatio="none"
              aria-hidden="true"
              className="pointer-events-none absolute left-0 top-1 bottom-1 w-0.5 h-[calc(100%-8px)] overflow-visible"
            >
              <line
                data-auth-margin-rule
                x1="1"
                y1="0"
                x2="1"
                y2="220"
                stroke="currentColor"
                className="text-primary/50"
                strokeWidth="1.5"
              />
            </svg>

            <p className="text-xs font-mono text-muted-foreground tabular-nums mb-3">
              Archival record · 1896 · 2 competing citations
            </p>

            <h1 className="font-heading font-normal text-2xl xl:text-3xl leading-[1.2] tracking-[-0.015em] text-foreground">
              Did Jose Rizal sign a retraction document before execution?
            </h1>

            <div className="mt-6 rounded-xl border border-border bg-background divide-y divide-border">
              {SPECIMEN_CITATIONS.map((entry) => (
                <div key={entry.scholar} className="p-5 space-y-2">
                  <div className="flex items-baseline justify-between gap-4">
                    <p className="text-sm font-sans font-medium text-foreground">
                      {entry.scholar}
                    </p>
                    <span className="text-xs font-mono text-muted-foreground tabular-nums shrink-0">
                      {entry.pages}
                    </span>
                  </div>
                  <p className="text-xs font-mono text-muted-foreground">
                    {entry.work} · {entry.stance}
                  </p>
                  <p className="text-xs font-sans text-muted-foreground leading-relaxed">
                    {entry.summary}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Scriptorium Engraving anchored at lower edge */}
        <div
          aria-hidden="true"
          className="pointer-events-none select-none relative w-full mt-auto"
        >
          <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-card to-transparent z-10" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/footer-scriptorium.webp?v=3"
            alt=""
            width={1344}
            height={438}
            loading="eager"
            decoding="async"
            className="w-full h-40 xl:h-48 block object-cover object-bottom opacity-85"
          />
        </div>
      </aside>

      {/* Right Form Stage */}
      <main className="lg:col-span-7 flex flex-col justify-between px-6 py-6 sm:px-10 sm:py-8 bg-background">
        {/* Top Navigation */}
        <header
          data-auth-enter
          className="flex items-center justify-between gap-4 w-full max-w-2xl mx-auto"
        >
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs font-sans font-medium text-muted-foreground hover:text-foreground transition-colors duration-150"
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} size={16} />
            <span>Back to Istifsar AI</span>
          </Link>

          <div className="text-xs font-sans text-muted-foreground">
            {mode === 'login' && (
              <>
                No account yet?{' '}
                <Link
                  href="/signup"
                  className="font-medium text-foreground hover:text-primary transition-colors duration-150 underline underline-offset-4 decoration-border hover:decoration-primary"
                >
                  Create account
                </Link>
              </>
            )}
            {mode === 'signup' && (
              <>
                Already registered?{' '}
                <Link
                  href="/login"
                  className="font-medium text-foreground hover:text-primary transition-colors duration-150 underline underline-offset-4 decoration-border hover:decoration-primary"
                >
                  Sign in
                </Link>
              </>
            )}
            {mode === 'forgot' && (
              <Link
                href="/login"
                className="font-medium text-foreground hover:text-primary transition-colors duration-150 underline underline-offset-4 decoration-border hover:decoration-primary"
              >
                Sign in
              </Link>
            )}
          </div>
        </header>

        {/* Form Column */}
        <div className="w-full max-w-md mx-auto my-auto py-8">
          <Link
            href="/"
            data-auth-enter
            className="mb-6 inline-flex items-center gap-2 text-foreground lg:hidden"
          >
            <HugeiconsIcon icon={QuillWrite01Icon} size={18} className="text-primary shrink-0" />
            <span className="font-heading text-lg font-medium tracking-[-0.01em]">
              Istifsar AI
            </span>
          </Link>

          <div data-auth-enter className="mb-6 space-y-2">
            <h2 className="font-heading font-normal text-3xl tracking-[-0.015em] text-foreground leading-tight">
              {formTitle}
            </h2>
            <p className="font-sans text-sm text-muted-foreground leading-relaxed">
              {formSubtitle}
            </p>
          </div>

          <div
            data-auth-enter
            className="rounded-xl border border-border bg-card p-6 sm:p-8"
          >
            {children}
          </div>
        </div>

        {/* Quiet Footer */}
        <footer
          data-auth-enter
          className="w-full max-w-2xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs font-sans text-muted-foreground pt-2"
        >
          <span>Philippine historiography archive</span>
          <div className="flex items-center gap-4">
            <Link href="/about" className="hover:text-foreground transition-colors duration-150">
              About
            </Link>
            <Link href="/privacy" className="hover:text-foreground transition-colors duration-150">
              Privacy
            </Link>
          </div>
        </footer>
      </main>
    </div>
  );
}
