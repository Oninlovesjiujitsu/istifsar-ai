import { cn } from '@/src/lib/utils';

type IstifsarMarkProps = {
  size?: number;
  className?: string;
};

export default function IstifsarMark({
  size = 28,
  className,
}: IstifsarMarkProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      className={cn('shrink-0', className)}
    >
      <rect width="32" height="32" rx="7" className="fill-primary" />
      <rect
        x="2.25"
        y="2.25"
        width="27.5"
        height="27.5"
        rx="5"
        fill="none"
        className="stroke-primary-foreground/25"
        strokeWidth="0.9"
      />
      <path
        fillRule="evenodd"
        className="fill-primary-foreground"
        d="M16 5.4C18.8 9.2 22.1 12.2 22.1 15.6C22.1 17.6 20.1 19.3 19.3 21.8H12.7C11.9 19.3 9.9 17.6 9.9 15.6C9.9 12.2 13.2 9.2 16 5.4ZM16 14.15A1.65 1.65 0 1 0 16 17.45A1.65 1.65 0 1 0 16 14.15Z"
      />
      <line
        x1="16"
        y1="7.5"
        x2="16"
        y2="14.5"
        className="stroke-primary"
        strokeWidth="1.05"
        strokeLinecap="round"
      />
      <rect
        x="11.7"
        y="23.6"
        width="8.6"
        height="1.9"
        rx="0.95"
        className="fill-primary-foreground"
      />
    </svg>
  );
}
