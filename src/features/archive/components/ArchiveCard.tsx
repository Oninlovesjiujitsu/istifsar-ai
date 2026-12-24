import Link from 'next/link';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRight01Icon } from '@hugeicons/core-free-icons';

type ArchiveCardProps = {
  href: string;
  title: string;
  description: string;
  stat: string;
};

export default function ArchiveCard({ href, title, description, stat }: ArchiveCardProps) {
  return (
    <Link
      href={href}
      className="group rounded-xl border border-border/80 bg-card/70 hover:bg-card hover:border-foreground/30 p-6 flex flex-col justify-between gap-6 h-full transition-[background-color,border-color] duration-150 focus:outline-none focus:ring-2 focus:ring-primary/30"
    >
      <div className="flex flex-col gap-3">
        <div className="text-xs font-mono tabular-nums text-muted-foreground">
          {stat}
        </div>
        <h3 className="font-heading font-medium text-xl text-foreground group-hover:text-primary transition-colors duration-150 leading-snug">
          {title}
        </h3>
        <p className="text-sm font-sans text-muted-foreground leading-relaxed line-clamp-3">
          {description}
        </p>
      </div>

      <div className="pt-4 border-t border-border/60 flex items-center justify-between text-xs font-sans font-medium text-foreground group-hover:text-primary transition-colors duration-150">
        <span>Open collection</span>
        <HugeiconsIcon
          icon={ArrowRight01Icon}
          size={15}
          className="text-muted-foreground group-hover:text-primary group-hover:translate-x-0.5 transition-[transform,color] duration-150"
        />
      </div>
    </Link>
  );
}
