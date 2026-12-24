'use client';

import { useEffect, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowUp01Icon } from '@hugeicons/core-free-icons';

const SHOW_AFTER = 600;

export default function FloatingBackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > SHOW_AFTER);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const scrollTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <button
      type="button"
      onClick={scrollTop}
      aria-label="Back to top"
      tabIndex={visible ? 0 : -1}
      className={`fixed bottom-6 right-6 z-40 w-10 h-10 flex items-center justify-center rounded-lg bg-card/95 backdrop-blur-xs border border-border/80 text-muted-foreground hover:text-foreground hover:border-foreground/30 shadow-xs transition-[opacity,transform,color,border-color] duration-150 cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/40 ${
        visible
          ? 'opacity-100 translate-y-0 pointer-events-auto'
          : 'opacity-0 translate-y-2 pointer-events-none'
      }`}
    >
      <HugeiconsIcon icon={ArrowUp01Icon} size={18} />
    </button>
  );
}
