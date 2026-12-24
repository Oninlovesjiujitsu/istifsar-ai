'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/src/features/auth/hooks/use-auth';
import SignOutButton from '@/src/components/layout/SignOutButton';
import { HugeiconsIcon } from '@hugeicons/react';
import { QuillWrite01Icon } from '@hugeicons/core-free-icons';
import { gsap, useGSAP, ScrollTrigger, GSAP_EASE, GSAP_DURATION, MOTION_QUERY } from '@/src/lib/gsap';

const navSections = ['pillars', 'agoncillo', 'personas', 'collections', 'boundaries'] as const;
type SectionId = (typeof navSections)[number];

const navItems: { id: SectionId; name: string }[] = [
  { id: 'pillars', name: 'Capabilities' },
  { id: 'agoncillo', name: 'Agoncillo Principle' },
  { id: 'personas', name: 'Ecosystem' },
  { id: 'collections', name: 'Archive Vault' },
  { id: 'boundaries', name: 'Ethical Limits' },
];

export default function LandingNavbar() {
  const [activeSection, setActiveSection] = useState<SectionId | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const { role, loading } = useAuth();
  const pathname = usePathname();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useGSAP(
    () => {
      if (pathname !== '/') return;

      const triggers: ScrollTrigger[] = [];

      navSections.forEach((id) => {
        const el = document.getElementById(id);
        if (!el) return;

        triggers.push(
          ScrollTrigger.create({
            trigger: el,
            start: 'top 35%',
            end: 'bottom 35%',
            onEnter: () => setActiveSection(id),
            onEnterBack: () => setActiveSection(id),
          })
        );
      });

      const mm = gsap.matchMedia();
      mm.add(MOTION_QUERY, () => {
        if (navRef.current) {
          gsap.from(navRef.current, {
            y: -8,
            opacity: 0,
            duration: GSAP_DURATION.base,
            ease: GSAP_EASE,
            clearProps: 'transform,opacity',
          });
        }

        if (progressRef.current) {
          gsap.fromTo(
            progressRef.current,
            { scaleX: 0 },
            {
              scaleX: 1,
              ease: 'none',
              scrollTrigger: {
                trigger: document.documentElement,
                start: 'top top',
                end: 'bottom bottom',
                scrub: 0.2,
              },
            }
          );
        }
      });

      return () => {
        triggers.forEach((t) => t.kill());
      };
    },
    { scope: navRef, dependencies: [pathname] }
  );

  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  const handleScrollToSection = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, id: string, closeMenu = false) => {
      const el = document.getElementById(id);
      if (el) {
        e.preventDefault();
        if (closeMenu) {
          setMobileMenuOpen(false);
          document.body.style.overflow = '';
        }
        setTimeout(() => {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, closeMenu ? 120 : 0);
      }
    },
    []
  );

  const authHref =
    role === 'admin' ? '/admin' : role === 'verified_historian' ? '/dashboard' : '/explore';

  return (
    <nav
      ref={navRef}
      className={`fixed top-0 w-full z-50 bg-background/90 backdrop-blur-sm border-b transition-colors duration-200 ${
        scrolled ? 'border-border' : 'border-border/60'
      }`}
    >
      <div className="h-16 flex justify-between items-center px-6 max-w-6xl mx-auto">
        {/* Brand */}
        <Link
          href="/"
          onClick={(e) => {
            if (pathname === '/') {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }
          }}
          className="flex items-center gap-2 text-foreground hover:text-primary transition-colors duration-150 shrink-0"
        >
          <HugeiconsIcon icon={QuillWrite01Icon} size={18} className="text-primary shrink-0" />
          <span className="font-heading text-lg font-medium tracking-[-0.01em]">
            Istifsar AI
          </span>
        </Link>

        {/* Desktop Nav Links */}
        <div className="hidden lg:flex items-center gap-7 ml-auto">
          {navItems.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <a
                key={item.id}
                href={pathname === '/' ? `#${item.id}` : `/#${item.id}`}
                onClick={(e) => handleScrollToSection(e, item.id)}
                className={`relative py-1 text-sm font-sans font-normal transition-colors duration-150 whitespace-nowrap ${
                  isActive
                    ? 'text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                }`}
              >
                {item.name}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[2px] h-[1.5px] bg-primary"
                  />
                )}
              </a>
            );
          })}
        </div>

        {/* Desktop Auth Controls */}
        <div className="hidden lg:flex items-center gap-5 ml-8">
          {!loading && role ? (
            <>
              <div className="text-sm font-sans text-muted-foreground hover:text-foreground transition-colors duration-150">
                <SignOutButton />
              </div>
              <Link
                href={authHref}
                className="inline-flex items-center justify-center h-9 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-sans font-medium hover:bg-foreground transition-colors duration-150 whitespace-nowrap"
              >
                Go to workspace
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="text-sm font-sans font-normal text-muted-foreground hover:text-foreground transition-colors duration-150 whitespace-nowrap"
              >
                Sign in
              </Link>
              <Link
                href="/signup"
                className="inline-flex items-center justify-center h-9 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-sans font-medium hover:bg-foreground transition-colors duration-150 whitespace-nowrap"
              >
                Join as historian
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu toggle */}
        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          className="lg:hidden relative w-10 h-10 flex items-center justify-center text-foreground hover:text-primary cursor-pointer transition-colors duration-150"
          aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={mobileMenuOpen}
        >
          <span
            className={`absolute h-[1.5px] w-5 bg-current transition-transform duration-200 ${
              mobileMenuOpen ? 'rotate-45 translate-y-0' : '-translate-y-1.5'
            }`}
          />
          <span
            className={`absolute h-[1.5px] w-5 bg-current transition-opacity duration-150 ${
              mobileMenuOpen ? 'opacity-0' : 'opacity-100'
            }`}
          />
          <span
            className={`absolute h-[1.5px] w-5 bg-current transition-transform duration-200 ${
              mobileMenuOpen ? '-rotate-45 translate-y-0' : 'translate-y-1.5'
            }`}
          />
        </button>
      </div>

      {/* Mobile menu dropdown */}
      <div
        className={`lg:hidden grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          mobileMenuOpen ? 'grid-rows-[1fr] opacity-100 border-t border-border/70' : 'grid-rows-[0fr] opacity-0'
        } bg-background`}
      >
        <div className="overflow-hidden">
          <div className="flex flex-col px-6 py-4 gap-1">
            {navItems.map((item) => (
              <a
                key={item.id}
                href={pathname === '/' ? `#${item.id}` : `/#${item.id}`}
                onClick={(e) => handleScrollToSection(e, item.id, true)}
                className="h-10 flex items-center text-sm font-sans text-foreground/90 hover:text-primary transition-colors duration-150"
              >
                {item.name}
              </a>
            ))}

            <div className="my-2 h-px bg-border/60" />

            {!loading && role ? (
              <div className="flex flex-col gap-2 pt-1">
                <Link
                  href={authHref}
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex items-center justify-center h-10 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-sans font-medium"
                >
                  Go to workspace
                </Link>
                <div className="h-10 flex items-center justify-center text-sm font-sans text-muted-foreground hover:text-foreground transition-colors">
                  <SignOutButton />
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-2 pt-1">
                <Link
                  href="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex items-center justify-center h-10 text-sm font-sans text-foreground hover:text-primary transition-colors"
                >
                  Sign in
                </Link>
                <Link
                  href="/signup"
                  onClick={() => setMobileMenuOpen(false)}
                  className="inline-flex items-center justify-center h-10 px-4 rounded-lg bg-primary text-primary-foreground text-sm font-sans font-medium"
                >
                  Join as historian
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Reading-progress ink hairline on the landing page */}
      {pathname === '/' && (
        <div
          ref={progressRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] bg-primary origin-left scale-x-0"
        />
      )}
    </nav>
  );
}
