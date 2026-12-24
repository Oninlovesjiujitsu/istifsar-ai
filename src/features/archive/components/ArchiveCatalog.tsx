'use client';

import { useEffect, useState, useRef } from 'react';
import { getArchiveCatalog } from '@/src/features/publications/actions/catalog';
import type { CatalogTag } from '@/src/lib/cache/redis';
import { useAuth } from '@/src/features/auth/hooks/use-auth';
import {
  gsap,
  useGSAP,
  ScrollTrigger,
  GSAP_EASE,
  GSAP_DURATION,
  MOTION_QUERY,
  createScrollMaskedHeading,
} from '@/src/lib/gsap';
import ArchiveCard from './ArchiveCard';

export default function ArchiveCatalog() {
  const [collections, setCollections] = useState<CatalogTag[]>([]);
  const [loading, setLoading] = useState(true);
  const { role } = useAuth();
  const sectionRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const getDestination = (slug: string) => {
    if (role === 'verified_historian') return '/dashboard';
    if (role === 'admin') return '/admin';
    return `/documents/${slug}`;
  };

  useEffect(() => {
    let active = true;
    getArchiveCatalog()
      .then((data) => {
        if (!active) return;
        const topThree = [...data]
          .sort((a, b) => b.count - a.count)
          .slice(0, 3);
        setCollections(topThree);
      })
      .finally(() => {
        if (!active) return;
        setLoading(false);
        requestAnimationFrame(() => {
          ScrollTrigger.refresh();
        });
      });
    return () => {
      active = false;
    };
  }, []);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add(MOTION_QUERY, () => {
        const revertHeading = createScrollMaskedHeading(
          headingRef.current,
          sectionRef.current
        );

        gsap.from('[data-catalog-rule]', {
          scaleX: 0,
          transformOrigin: 'left center',
          duration: GSAP_DURATION.reveal,
          ease: GSAP_EASE,
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 80%',
            once: true,
          },
        });

        gsap.from('[data-catalog-reveal]', {
          y: 10,
          opacity: 0,
          duration: 0.45,
          stagger: 0.06,
          ease: GSAP_EASE,
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top 78%',
            once: true,
          },
        });

        return () => {
          revertHeading();
        };
      });
    },
    { scope: sectionRef, dependencies: [loading] }
  );

  return (
    <section
      id="collections"
      ref={sectionRef}
      className="max-w-6xl mx-auto px-6 py-20 sm:py-28 scroll-mt-16"
    >
      <div className="max-w-2xl mb-10 sm:mb-12">
        <p data-catalog-reveal className="text-xs font-mono text-muted-foreground mb-3 tabular-nums">
          § 05 · Archive vault
        </p>
        <h2
          ref={headingRef}
          className="font-heading font-normal text-3xl sm:text-4xl text-foreground tracking-[-0.015em] leading-[1.18] mb-4"
        >
          The digital collections
        </h2>
        <div data-catalog-rule className="w-20 h-px bg-primary/40" />
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="rounded-xl border border-border/60 bg-card/50 p-6 h-48"
            />
          ))}
        </div>
      ) : collections.length === 0 ? (
        <p className="text-muted-foreground text-sm font-sans">
          No collections available yet. Writings are being added to the archive.
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
          {collections.map((collection) => (
            <div key={collection.id} data-catalog-reveal className="h-full">
              <ArchiveCard
                href={getDestination(collection.slug)}
                title={collection.name}
                description={collection.description ?? `Explore writings tagged with ${collection.name}.`}
                stat={`${collection.count} ${collection.count === 1 ? 'writing' : 'writings'}`}
              />
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
