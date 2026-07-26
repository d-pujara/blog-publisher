import { cn } from "@/lib/utils";

interface LogoProps {
  size?: number;
  wordmark?: boolean;
  className?: string;
}

export function Logo({ size = 24, wordmark = false, className }: LogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 100 100"
        width={size}
        height={size}
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Cascading pages semicircle (half-moon below the book) */}
        <path d="M22 50 A 28 28 0 0 0 78 50" strokeWidth="1.5" />
        {/* Page edge lines inside the semicircle */}
        <path d="M28 56 A 22 22 0 0 0 72 56" strokeWidth="1" opacity="0.7" />
        <path d="M34 62 A 16 16 0 0 0 66 62" strokeWidth="1" opacity="0.55" />
        <path d="M40 68 A 10 10 0 0 0 60 68" strokeWidth="1" opacity="0.4" />
        {/* Closed book top edge */}
        <line x1="22" y1="50" x2="78" y2="50" strokeWidth="2" />
        {/* Paper sheet sitting on top of the book */}
        <rect x="30" y="30" width="40" height="20" strokeWidth="1.5" />
        {/* Diagonal pen across the paper (top-left to bottom-right) */}
        <line x1="26" y1="26" x2="72" y2="52" strokeWidth="2.5" />
        {/* Pen tip — filled triangle at the bottom-right end */}
        <path
          d="M72 52 L 78 56 L 74 48 Z"
          fill="currentColor"
          strokeWidth="1"
        />
      </svg>
      {wordmark && (
        <span
          className="font-semibold tracking-tight"
          style={{
            fontFamily: "var(--font-serif)",
            fontSize: `${Math.round(size * 0.85)}px`,
            lineHeight: 1,
          }}
        >
          Abovewritten
        </span>
      )}
    </span>
  );
}
