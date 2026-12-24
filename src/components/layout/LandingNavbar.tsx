'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/src/features/auth/hooks/use-auth';
import SignOutButton from '@/src/components/layout/SignOutButton';
import { HugeiconsIcon } from '@hugeicons/react';
import { QuillWrite01Icon } from '@hugeicons/core-free-icons';
import {
  gsap,
  useGSAP,
  ScrollTrigger,
  Flip,
  GSAP_EASE,
  GSAP_DURATION,
  MOTION_QUERY,
} from '@/src/lib/gsap';

const navSections = [
  'pillars',
  'agoncillo',
  'personas',
  'collections',
  'boundaries',
] as const;
type SectionId = (typeof navSections)[number];
type ActiveNavKey = SectionId | 'about' | null;

const navItems: { id: SectionId; index: string; name: string }[] = [
  { id: 'pillars', index: '01', name: 'Capabilities' },
  { id: 'agoncillo', index: '02', name: 'Agoncillo Principle' },
  { id: 'personas', index: '03', name: 'Ecosystem' },
  { id: 'collections', index: '04', name: 'Archive Vault' },
  { id: 'boundaries', index: '05', name: 'Ethical Limits' },
];

export default function LandingNavbar() {
  const [activeSection, setActiveSection] = useState<SectionId | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const flipStateRef = useRef<ReturnType<typeof Flip.getState> | null>(null);
  const hasMountedActiveRef = useRef(false);
  const { role, loading } = useAuth();
  const pathname = usePathname();

  const showProgressBar = pathname === '/' || pathname === '/about';
  const activeKey: ActiveNavKey =
    pathname === '/about' ? 'about' : pathname === '/' ? activeSection : null;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close mobile menu on Escape
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen]);

  // Lock body scroll while mobile drawer is open
  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileMenuOpen]);

  // Entrance, reading-progress bar, and ScrollTrigger active-section tracking
  useGSAP(
    () => {
      const triggers: ScrollTrigger[] = [];

      const captureAndSetSection = (next: SectionId | null) => {
        const indicator = navRef.current?.querySelector(
          '[data-flip-id="navbar-active-indicator"]'
        );
        if (indicator) {
          flipStateRef.current = Flip.getState(indicator);
        }
        setActiveSection(next);
      };

      if (pathname === '/') {
        navSections.forEach((id) => {
          const el = document.getElementById(id);
          if (!el) return;

          triggers.push(
            ScrollTrigger.create({
              trigger: el,
              start: 'top 35%',
              end: 'bottom 35%',
              onEnter: () => captureAndSetSection(id),
              onEnterBack: () => captureAndSetSection(id),
              ...(id === 'pillars'
                ? { onLeaveBack: () => captureAndSetSection(null) }
                : {}),
            })
          );
        });
      }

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

        if (showProgressBar && progressRef.current) {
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
    { scope: navRef, dependencies: [pathname, showProgressBar] }
  );

  // React-safe Flip animation for the active underline across desktop nav links
  useGSAP(
    () => {
      if (!hasMountedActiveRef.current) {
        hasMountedActiveRef.current = true;
        return;
      }

      const mm = gsap.matchMedia();
      mm.add(MOTION_QUERY, () => {
        if (flipStateRef.current) {
          Flip.from(flipStateRef.current, {
            duration: 0.22,
            ease: GSAP_EASE,
            targets: '[data-flip-id="navbar-active-indicator"]',
          });
          flipStateRef.current = null;
        }
      });

      return () => {
        flipStateRef.current = null;
      };
    },
    { scope: navRef, dependencies: [activeKey] }
  );

  const handleScrollToSection = useCallback(
    (
      e: React.MouseEvent<HTMLAnchorElement>,
      id: SectionId,
      closeMenu = false
    ) => {
      const el = document.getElementById(id);
      if (el) {
        e.preventDefault();
        const indicator = navRef.current?.querySelector(
          '[data-flip-id="navbar-active-indicator"]'
        );
        if (indicator) {
          flipStateRef.current = Flip.getState(indicator);
        }
        setActiveSection(id);

        if (closeMenu) {
          setMobileMenuOpen(false);
          document.body.style.overflow = '';
        }
        setTimeout(
          () => {
            el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          },
          closeMenu ? 120 : 0
        );
      }
    },
    []
  );

  const authHref =
    role === 'admin'
      ? '/admin'
      : role === 'verified_historian'
        ? '/dashboard'
        : '/explore';

  const navElevated = scrolled || mobileMenuOpen;

  return (
    <>
      <nav
        ref={navRef}
        aria-label="Primary navigation"
        className={`fixed top-0 inset-x-0 z-50 border-b transition-[background-color,border-color,box-shadow] duration-200 ${
          navElevated
            ? 'bg-background/95 backdrop-blur-md border-border shadow-[0_1px_12px_rgba(43,37,33,0.04)]'
            : 'bg-background/80 backdrop-blur-sm border-border/50'
        }`}
      >
        <div className="h-16 flex items-center justify-between gap-4 px-6 max-w-6xl mx-auto">
          {/* Left: Brand Bookplate */}
          <Link
            href="/"
            onClick={(e) => {
              if (pathname === '/') {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
            className="group flex items-center gap-2.5 text-foreground hover:text-primary transition-colors duration-150 shrink-0"
          >
            <span className="w-7 h-7 rounded-md border border-border/80 bg-card/70 flex items-center justify-center text-primary group-hover:border-primary/50 transition-colors duration-150 shrink-0">
              <HugeiconsIcon icon={QuillWrite01Icon} size={15} />
            </span>
            <span className="font-heading text-lg font-medium tracking-[-0.01em] whitespace-nowrap">
              Istifsar AI
            </span>
          </Link>

          {/* Center: Navigation Links */}
          <div className="hidden lg:flex items-center gap-4 xl:gap-6">
            {navItems.map((item) => {
              const isActive = activeKey === item.id;
              return (
                <a
                  key={item.id}
                  href={pathname === '/' ? `#${item.id}` : `/#${item.id}`}
                  onClick={(e) => handleScrollToSection(e, item.id)}
                  className={`relative py-1 text-[13px] xl:text-sm font-sans font-normal transition-colors duration-150 whitespace-nowrap ${
                    isActive
                      ? 'text-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {item.name}
                  {isActive && (
                    <span
                      data-flip-id="navbar-active-indicator"
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-0.75 h-[1.5px] bg-primary"
                    />
                  )}
                </a>
              );
            })}

            <span aria-hidden="true" className="h-3.5 w-px bg-border/80 shrink-0" />

            <Link
              href="/about"
              aria-current={activeKey === 'about' ? 'page' : undefined}
              className={`relative py-1 text-[13px] xl:text-sm font-sans font-normal transition-colors duration-150 whitespace-nowrap ${
                activeKey === 'about'
                  ? 'text-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              About
              {activeKey === 'about' && (
                <span
                  data-flip-id="navbar-active-indicator"
                  aria-hidden="true"
                  className="absolute inset-x-0 -bottom-0.75 h-[1.5px] bg-primary"
                />
              )}
            </Link>
          </div>

          {/* Right: Auth Controls */}
          <div className="hidden lg:flex items-center gap-4 shrink-0">
            {!loading && role ? (
              <>
                <div className="text-[13px] xl:text-sm font-sans text-muted-foreground hover:text-foreground transition-colors duration-150">
                  <SignOutButton />
                </div>
                <Link
                  href={authHref}
                  className="inline-flex items-center justify-center h-9 px-4 rounded-lg bg-primary text-primary-foreground text-[13px] xl:text-sm font-sans font-medium hover:bg-foreground transition-colors duration-150 whitespace-nowrap active:scale-[0.98]"
                >
                  Go to workspace
                </Link>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="text-[13px] xl:text-sm font-sans font-normal text-muted-foreground hover:text-foreground transition-colors duration-150 whitespace-nowrap"
                >
                  Sign in
                </Link>
                <Link
                  href="/signup"
                  className="inline-flex items-center justify-center h-9 px-4 rounded-lg bg-primary text-primary-foreground text-[13px] xl:text-sm font-sans font-medium hover:bg-foreground transition-colors duration-150 whitespace-nowrap active:scale-[0.98]"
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
            className="lg:hidden relative w-10 h-10 flex items-center justify-center rounded-md text-foreground hover:text-primary hover:bg-card/60 cursor-pointer transition-colors duration-150"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
            aria-controls="landing-mobile-menu"
          >
            <span
              className={`absolute h-[1.5px] w-5 bg-current transition-transform duration-200 ${
                mobileMenuOpen
                  ? 'rotate-45 translate-y-0'
                  : '-translate-y-1.5'
              }`}
            />
            <span
              className={`absolute h-[1.5px] w-5 bg-current transition-opacity duration-150 ${
                mobileMenuOpen ? 'opacity-0' : 'opacity-100'
              }`}
            />
            <span
              className={`absolute h-[1.5px] w-5 bg-current transition-transform duration-200 ${
                mobileMenuOpen
                  ? '-rotate-45 translate-y-0'
                  : 'translate-y-1.5'
              }`}
            />
          </button>
        </div>

        {/* Mobile menu dropdown */}
        <div
          id="landing-mobile-menu"
          className={`lg:hidden grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            mobileMenuOpen
              ? 'grid-rows-[1fr] opacity-100 visible pointer-events-auto border-t border-border/70'
              : 'grid-rows-[0fr] opacity-0 invisible pointer-events-none'
          } bg-background`}
        >
          <div className="overflow-hidden">
            <div className="flex flex-col px-6 py-4 gap-0.5">
              {navItems.map((item) => (
                <a
                  key={item.id}
                  href={pathname === '/' ? `#${item.id}` : `/#${item.id}`}
                  onClick={(e) => handleScrollToSection(e, item.id, true)}
                  className={`h-10 flex items-center gap-3 text-sm font-sans transition-colors duration-150 ${
                    activeKey === item.id
                      ? 'text-primary font-medium'
                      : 'text-foreground/90 hover:text-primary'
                  }`}
                >
                  <span className="font-mono text-[11px] tabular-nums text-muted-foreground w-5">
                    {item.index}
                  </span>
                  <span>{item.name}</span>
                </a>
              ))}

              <div className="my-1.5 h-px bg-border/60" />

              <Link
                href="/about"
                onClick={() => setMobileMenuOpen(false)}
                aria-current={activeKey === 'about' ? 'page' : undefined}
                className={`h-10 flex items-center gap-3 text-sm font-sans transition-colors duration-150 ${
                  activeKey === 'about'
                    ? 'text-primary font-medium'
                    : 'text-foreground/90 hover:text-primary'
                }`}
              >
                <span className="font-mono text-[11px] tabular-nums text-muted-foreground w-5">
                  §
                </span>
                <span>About</span>
              </Link>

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

        {/* Reading-progress ink hairline on / and /about */}
        {showProgressBar && (
          <div
            ref={progressRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] bg-primary origin-left scale-x-0"
          />
        )}
      </nav>

      {/* Tap-outside backdrop scrim when mobile drawer is open */}
      {mobileMenuOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-x-0 top-16 bottom-0 bg-foreground/15 z-40 lg:hidden"
        />
      )}
    </>
  );
}
