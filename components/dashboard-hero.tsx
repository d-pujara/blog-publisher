"use client";

import Link from "next/link";
import { Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export interface DashboardStats {
  total_posts: number;
  published_posts: number;
  draft_posts: number;
  total_words: number;
  streak_days: number;
  voice_freshness_days: number | null;
  top_tags?: Array<{ tag: string; count: number }>;
  top_words?: Array<{ word: string; count: number }>;
}

interface Props {
  stats: DashboardStats | null;
}

function formatNumber(n: number): string {
  if (n >= 10000) return `${(n / 1000).toFixed(1)}k`;
  if (n >= 1000) return n.toLocaleString("en-US");
  return String(n);
}

function freshnessLabel(days: number | null): {
  value: string;
  label: string;
  isCTA: boolean;
  tone: "fresh" | "aging" | "stale" | "empty";
} {
  if (days === null) {
    return { value: "Build it", label: "voice profile", isCTA: true, tone: "empty" };
  }
  if (days <= 3) {
    return { value: "Fresh", label: "voice profile", isCTA: false, tone: "fresh" };
  }
  if (days <= 14) {
    return { value: `${days}d`, label: "voice age", isCTA: false, tone: "aging" };
  }
  return { value: `${days}d`, label: "voice age — refresh?", isCTA: false, tone: "stale" };
}

function Tile({
  value,
  label,
  sublabel,
  href,
  accent,
}: {
  value: React.ReactNode;
  label: string;
  sublabel?: string;
  href?: string;
  accent?: "default" | "muted" | "accent";
}) {
  const inner = (
    <div
      className={cn(
        "group relative flex h-full flex-col justify-between rounded-[var(--radius)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 transition-all duration-200",
        "hover:-translate-y-px hover:shadow-[0_2px_12px_-4px_rgba(26,20,16,0.08)] hover:border-[color-mix(in_oklab,var(--color-border),var(--color-fg)_15%)]",
        href && "cursor-pointer"
      )}
    >
      <div
        className={cn(
          "font-serif text-3xl font-semibold leading-none tracking-tight",
          accent === "muted" && "text-[var(--color-muted)]",
          accent === "accent" && "text-[var(--color-accent)]"
        )}
      >
        {value}
      </div>
      <div className="mt-4">
        <div className="text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--color-muted)]">
          {label}
        </div>
        {sublabel && (
          <div className="mt-0.5 text-xs text-[var(--color-muted)]">{sublabel}</div>
        )}
      </div>
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="block h-full">
        {inner}
      </Link>
    );
  }
  return inner;
}

export function DashboardHero({ stats }: Props) {
  const empty = !stats;

  const words = stats?.total_words ?? 0;
  const streak = stats?.streak_days ?? 0;
  const drafts = stats?.draft_posts ?? 0;
  const freshness = freshnessLabel(stats?.voice_freshness_days ?? null);

  return (
    <section
      aria-label="Writing stats"
      className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4"
    >
      <Tile
        value={empty ? "—" : formatNumber(words)}
        label="words this week"
        sublabel={empty ? undefined : words === 1 ? "word" : undefined}
      />
      <Tile
        value={empty ? "—" : streak}
        label={streak === 1 ? "day streak" : "day streak"}
        sublabel={streak >= 7 ? "on a roll" : undefined}
      />
      <Tile
        value={empty ? "—" : drafts}
        label={drafts === 1 ? "draft in progress" : "drafts in progress"}
        href={drafts > 0 ? undefined : "/editor/new"}
      />

      {/* Voice freshness */}
      {freshness.isCTA ? (
        <Link
          href="/me"
          className={cn(
            "group relative flex h-full flex-col justify-between rounded-[var(--radius)] border border-dashed border-[var(--color-accent)]/40 bg-[var(--color-accent)]/[0.04] p-5 transition-all duration-200",
            "hover:-translate-y-px hover:shadow-[0_2px_12px_-4px_rgba(166,138,48,0.18)] hover:bg-[var(--color-accent)]/[0.08] hover:border-[var(--color-accent)]/70"
          )}
        >
          <div className="flex items-center gap-2 font-serif text-2xl font-semibold leading-none tracking-tight text-[var(--color-accent)]">
            <Sparkles className="h-5 w-5" />
            Build it
          </div>
          <div className="mt-4">
            <div className="text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--color-muted)]">
              voice profile
            </div>
            <div className="mt-0.5 text-xs text-[var(--color-accent)] group-hover:underline">
              Fingerprint your voice
              <span className="ml-0.5 transition-transform group-hover:translate-x-0.5 inline-block">→</span>
            </div>
          </div>
        </Link>
      ) : (
        <Link href="/me" className="block h-full">
          <div
            className={cn(
              "group relative flex h-full flex-col justify-between rounded-[var(--radius)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 transition-all duration-200 cursor-pointer",
              "hover:-translate-y-px hover:shadow-[0_2px_12px_-4px_rgba(26,20,16,0.08)] hover:border-[color-mix(in_oklab,var(--color-border),var(--color-fg)_15%)]"
            )}
          >
            <div className="flex items-baseline gap-1.5">
              <span
                className={cn(
                  "font-serif text-3xl font-semibold leading-none tracking-tight",
                  freshness.tone === "fresh" && "text-[var(--color-success)]",
                  freshness.tone === "aging" && "text-[var(--color-fg)]",
                  freshness.tone === "stale" && "text-[var(--color-warning)]"
                )}
              >
                {freshness.value}
              </span>
              {freshness.tone === "fresh" && (
                <Sparkles className="h-4 w-4 text-[var(--color-success)]" aria-hidden />
              )}
            </div>
            <div className="mt-4">
              <div className="text-[10px] font-medium uppercase tracking-[0.14em] text-[var(--color-muted)]">
                {freshness.label}
              </div>
            </div>
          </div>
        </Link>
      )}
    </section>
  );
}
