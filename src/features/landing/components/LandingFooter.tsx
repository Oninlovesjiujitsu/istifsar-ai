'use client';

import Link from 'next/link';
import { HugeiconsIcon } from '@hugeicons/react';
import { QuillWrite01Icon } from '@hugeicons/core-free-icons';
import ArchiveBookshelfSilhouette from '@/src/components/layout/ArchiveBookshelfSilhouette';

export default function LandingFooter({
  onContactClickAction,
}: {
  onContactClickAction: () => void;
}) {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="w-full relative z-20 bg-background border-t border-border overflow-hidden">
      <div className="relative z-10 w-full max-w-6xl mx-auto px-6 pt-16 pb-4 sm:pb-6">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-12 gap-x-8 gap-y-10 lg:gap-8 mb-14">
          {/* Brand Column */}
          <div className="col-span-2 md:col-span-3 lg:col-span-5 flex flex-col items-start">
            <Link
              href="/"
              className="flex items-center gap-2 text-foreground hover:text-primary transition-colors duration-150 mb-4"
            >
              <HugeiconsIcon icon={QuillWrite01Icon} size={18} className="text-primary shrink-0" />
              <span className="font-heading text-lg font-medium tracking-[-0.01em]">
                Istifsar AI
              </span>
            </Link>
            <p className="text-sm font-sans text-muted-foreground max-w-sm leading-relaxed mb-5">
              Preserving Philippine historiography through citation-grounded Graph RAG architecture and historian stewardship.
            </p>
            <a
              href="https://github.com/Oninlovesjiujitsu/istifsar-ai"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-xs font-sans text-muted-foreground hover:text-foreground transition-colors duration-150"
              aria-label="GitHub repository"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
              </svg>
              <span>Source repository</span>
            </a>
          </div>

          {/* Platform Links */}
          <div className="lg:col-span-3">
            <h3 className="text-sm font-sans font-medium text-foreground mb-4">Platform</h3>
            <ul className="space-y-3 text-sm font-sans">
              <li>
                <Link href="/explore" className="text-muted-foreground hover:text-foreground transition-colors duration-150">
                  Explore archive
                </Link>
              </li>
              <li>
                <Link href="/#pillars" className="text-muted-foreground hover:text-foreground transition-colors duration-150">
                  Capabilities
                </Link>
              </li>
              <li>
                <Link href="/#agoncillo" className="text-muted-foreground hover:text-foreground transition-colors duration-150">
                  Agoncillo Principle
                </Link>
              </li>
              <li>
                <Link href="/#personas" className="text-muted-foreground hover:text-foreground transition-colors duration-150">
                  Ecosystem
                </Link>
              </li>
              <li>
                <Link href="/about" className="text-muted-foreground hover:text-foreground transition-colors duration-150">
                  About
                </Link>
              </li>
            </ul>
          </div>

          {/* Legal Links */}
          <div className="lg:col-span-2">
            <h3 className="text-sm font-sans font-medium text-foreground mb-4">Legal</h3>
            <ul className="space-y-3 text-sm font-sans">
              <li>
                <Link href="/privacy" className="text-muted-foreground hover:text-foreground transition-colors duration-150">
                  Privacy policy
                </Link>
              </li>
              <li>
                <Link href="/terms" className="text-muted-foreground hover:text-foreground transition-colors duration-150">
                  Terms of service
                </Link>
              </li>
              <li>
                <Link href="/#boundaries" className="text-muted-foreground hover:text-foreground transition-colors duration-150">
                  Ethical limits
                </Link>
              </li>
            </ul>
          </div>

          {/* Connect Links */}
          <div className="lg:col-span-2">
            <h3 className="text-sm font-sans font-medium text-foreground mb-4">Connect</h3>
            <ul className="space-y-3 text-sm font-sans">
              <li>
                <button
                  type="button"
                  onClick={onContactClickAction}
                  className="text-muted-foreground hover:text-foreground transition-colors duration-150 cursor-pointer"
                >
                  Contact us
                </button>
              </li>
              <li>
                <Link href="/signup" className="text-muted-foreground hover:text-foreground transition-colors duration-150">
                  Join as historian
                </Link>
              </li>
              <li>
                <Link href="/login" className="text-muted-foreground hover:text-foreground transition-colors duration-150">
                  Sign in
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-6 border-t border-border/60 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 text-xs font-sans text-muted-foreground">
          <p className="tabular-nums">&copy; {currentYear} Istifsar AI. All rights reserved.</p>
          <p>
            Built by{' '}
            <a
              href="https://onin-portfolio.vercel.app"
              target="_blank"
              rel="noopener noreferrer"
              className="text-foreground underline underline-offset-4 decoration-border hover:decoration-primary hover:text-primary transition-colors duration-150"
            >
              Niño Olvis
            </a>
          </p>
        </div>
      </div>

      <ArchiveBookshelfSilhouette />
    </footer>
  );
}
