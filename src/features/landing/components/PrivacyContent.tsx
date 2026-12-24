'use client';

import { useRef } from 'react';
import Link from 'next/link';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRight01Icon, Shield01Icon } from '@hugeicons/core-free-icons';
import {
  gsap,
  useGSAP,
  SplitText,
  GSAP_EASE,
  GSAP_DURATION,
  MOTION_QUERY,
} from '@/src/lib/gsap';

export default function PrivacyContent() {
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

        gsap.from('[data-privacy-rule]', {
          scaleX: 0,
          transformOrigin: 'left center',
          duration: GSAP_DURATION.reveal,
          delay: 0.1,
          ease: GSAP_EASE,
        });

        gsap.from('[data-privacy-enter]', {
          y: 10,
          opacity: 0,
          duration: 0.45,
          stagger: 0.06,
          delay: 0.08,
          ease: GSAP_EASE,
          clearProps: 'transform,opacity',
        });

        gsap.from('[data-privacy-section]', {
          y: 10,
          opacity: 0,
          duration: 0.45,
          stagger: 0.06,
          delay: 0.16,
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
          data-privacy-enter
          className="text-xs font-mono text-muted-foreground mb-4 tabular-nums"
        >
          § 00 · Legal &amp; data stewardship · Updated July 2026
        </p>

        <h1
          ref={headlineRef}
          className="font-heading font-normal text-4xl sm:text-5xl text-foreground tracking-[-0.02em] leading-[1.12] mb-4"
        >
          Privacy Policy
        </h1>

        <p
          data-privacy-enter
          className="font-sans text-base sm:text-lg text-muted-foreground leading-relaxed"
        >
          Istifsar AI exists to connect curious minds and scholars with verified historical literature while minimizing ungrounded AI speculation. Historical research requires uncompromising privacy, transparent source attribution, and strict protection against commercial data harvesting or historical distortion.
        </p>
      </header>

      <div data-privacy-rule className="mt-10 h-px bg-border/80 w-full" />

      {/* Policy Sections */}
      <ol className="divide-y divide-border/70 border-b border-border/80">
        {/* 01 */}
        <li data-privacy-section className="py-8 sm:py-10">
          <p className="text-xs font-mono text-muted-foreground tabular-nums mb-3">
            Section 01
          </p>
          <h2 className="font-heading font-medium text-xl sm:text-2xl text-foreground leading-snug mb-3">
            Introduction &amp; Ethical Commitment
          </h2>
          <p className="text-sm sm:text-[15px] font-sans text-muted-foreground leading-relaxed max-w-2xl">
            Istifsar AI (&ldquo;the Platform,&rdquo; &ldquo;we,&rdquo; or &ldquo;our&rdquo;) is built upon{' '}
            <strong className="font-medium text-foreground">The Agoncillo Principle</strong>: strict reliance on the documented writings, publications, and archival records of trustworthy historians. In fulfilling this mission, we extend the same rigorous standards of integrity to your privacy. This policy outlines how we handle user data, protect research inquiries, and ensure zero commercial monetization of historical inquiry.
          </p>
        </li>

        {/* 02 */}
        <li data-privacy-section className="py-8 sm:py-10">
          <p className="text-xs font-mono text-muted-foreground tabular-nums mb-3">
            Section 02
          </p>
          <h2 className="font-heading font-medium text-xl sm:text-2xl text-foreground leading-snug mb-3">
            Information We Collect &amp; How It Is Used
          </h2>
          <p className="text-sm sm:text-[15px] font-sans text-muted-foreground leading-relaxed max-w-2xl">
            We collect minimal data necessary to facilitate scholarly exploration, manage role-based access control, and maintain archival records:
          </p>
          <ul className="mt-4 space-y-3 max-w-2xl text-sm sm:text-[15px] font-sans text-muted-foreground leading-relaxed">
            <li className="flex items-start gap-3">
              <span className="font-mono text-muted-foreground shrink-0 mt-0.5" aria-hidden="true">
                —
              </span>
              <span>
                <strong className="font-medium text-foreground">User Credentials &amp; Profiles:</strong>{' '}
                When you register as a History Reader or Verified Historian, we store your email address, username, display name, role permissions, and scholarly preferences using Supabase authentication services.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="font-mono text-muted-foreground shrink-0 mt-0.5" aria-hidden="true">
                —
              </span>
              <span>
                <strong className="font-medium text-foreground">Research Vault &amp; Query Logs:</strong>{' '}
                Queries and research prompts submitted to the Agoncillo Engine are processed to generate source-anchored answers. Conversations are saved to your personal Conversation Vault for ongoing research.
              </span>
            </li>
          </ul>
        </li>

        {/* 03 */}
        <li data-privacy-section className="py-8 sm:py-10">
          <p className="text-xs font-mono text-muted-foreground tabular-nums mb-3">
            Section 03
          </p>
          <h2 className="font-heading font-medium text-xl sm:text-2xl text-foreground leading-snug mb-3">
            AI Processing Transparency &amp; Third-Party Safeguards
          </h2>
          <p className="text-sm sm:text-[15px] font-sans text-muted-foreground leading-relaxed max-w-2xl">
            To synthesize responses grounded in indexed historian literature, your search queries (along with retrieved snippets of verified primary and secondary texts) are transmitted to the Google Generative AI (Gemini API).
          </p>

          <div className="mt-6 max-w-2xl rounded-r-lg border-l-2 border-primary/60 bg-card/70 px-5 sm:px-6 py-4 sm:py-5">
            <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground mb-3">
              <HugeiconsIcon
                icon={Shield01Icon}
                size={14}
                className="text-primary shrink-0"
              />
              <span>Enterprise Privacy Guarantee</span>
            </div>
            <ul className="space-y-2.5 text-sm font-sans text-foreground/90 leading-relaxed">
              <li className="flex items-start gap-3">
                <span className="font-mono text-muted-foreground shrink-0" aria-hidden="true">
                  —
                </span>
                <span>
                  Your queries are sent under developer enterprise terms and are{' '}
                  <strong className="font-medium text-foreground">
                    never used to train public foundation models
                  </strong>
                  .
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="font-mono text-muted-foreground shrink-0" aria-hidden="true">
                  —
                </span>
                <span>
                  We strip all personally identifiable information (email, real names, user IDs) before processing queries with AI services.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="font-mono text-muted-foreground shrink-0" aria-hidden="true">
                  —
                </span>
                <span>
                  Outputs are strictly constrained by retrieval context to prevent speculative AI hallucination.
                </span>
              </li>
            </ul>
          </div>
        </li>

        {/* 04 */}
        <li data-privacy-section className="py-8 sm:py-10">
          <p className="text-xs font-mono text-muted-foreground tabular-nums mb-3">
            Section 04
          </p>
          <h2 className="font-heading font-medium text-xl sm:text-2xl text-foreground leading-snug mb-3">
            Archival Integrity &amp; Source Attribution
          </h2>
          <div className="space-y-3 text-sm sm:text-[15px] font-sans text-muted-foreground leading-relaxed max-w-2xl">
            <p>
              Istifsar AI honors intellectual property and academic stewardship. Works uploaded by Verified Historians, primary manuscript transcriptions, and secondary literature citations remain strictly attributed to their respective authors, books, and archive tags.
            </p>
            <p>
              Research gap requests and community bounties submitted on the platform serve an open scholarly purpose: helping historians identify under-documented historical eras and expand the verified digital library.
            </p>
          </div>
        </li>

        {/* 05 */}
        <li data-privacy-section className="py-8 sm:py-10">
          <p className="text-xs font-mono text-muted-foreground tabular-nums mb-3">
            Section 05
          </p>
          <h2 className="font-heading font-medium text-xl sm:text-2xl text-foreground leading-snug mb-3">
            User Autonomy &amp; Vault Data Control
          </h2>
          <p className="text-sm sm:text-[15px] font-sans text-muted-foreground leading-relaxed max-w-2xl">
            You retain complete ownership over your research journey. You have the right to:
          </p>
          <ul className="mt-4 space-y-3 max-w-2xl text-sm sm:text-[15px] font-sans text-muted-foreground leading-relaxed">
            <li className="flex items-start gap-3">
              <span className="font-mono text-muted-foreground shrink-0 mt-0.5" aria-hidden="true">
                —
              </span>
              <span>
                <strong className="font-medium text-foreground">Clear Vault History:</strong>{' '}
                Delete individual conversation streams or clear your research history in Account Settings.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <span className="font-mono text-muted-foreground shrink-0 mt-0.5" aria-hidden="true">
                —
              </span>
              <span>
                <strong className="font-medium text-foreground">Account Erasure &amp; Termination:</strong>{' '}
                Request full account erasure, which permanently removes your personal profile credentials and user records from our servers.
              </span>
            </li>
          </ul>
        </li>

        {/* 06 */}
        <li data-privacy-section className="py-8 sm:py-10">
          <p className="text-xs font-mono text-muted-foreground tabular-nums mb-3">
            Section 06
          </p>
          <h2 className="font-heading font-medium text-xl sm:text-2xl text-foreground leading-snug mb-3">
            Philippine Data Privacy Act Compliance (R.A. 10173)
          </h2>
          <div className="space-y-3 text-sm sm:text-[15px] font-sans text-muted-foreground leading-relaxed max-w-2xl">
            <p>
              Republic Act No. 10173, known as the Data Privacy Act of 2012, protects the privacy rights of individuals while regulating the processing of personal information in the Philippines. It enforces a standardized approach to data protection across government and private sectors and is overseen by the National Privacy Commission.
            </p>
            <p>
              Istifsar AI strictly adheres to the principles of transparency, legitimate purpose, and proportionality mandated under Republic Act No. 10173 in all personal data processing activities.
            </p>
          </div>
        </li>

        {/* 07 */}
        <li data-privacy-section className="py-8 sm:py-10">
          <p className="text-xs font-mono text-muted-foreground tabular-nums mb-3">
            Section 07
          </p>
          <h2 className="font-heading font-medium text-xl sm:text-2xl text-foreground leading-snug mb-3">
            Contact &amp; Curatorial Inquiries
          </h2>
          <p className="text-sm sm:text-[15px] font-sans text-muted-foreground leading-relaxed max-w-2xl">
            For questions regarding our privacy standards, data autonomy, or to exercise your rights under the Data Privacy Act of 2012 (R.A. 10173), contact our curatorial team through the Contact link in the platform footer.
          </p>
        </li>
      </ol>

      {/* Bottom Return Strip */}
      <div
        data-privacy-enter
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
