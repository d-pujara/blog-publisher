"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Globe,
  Send,
  Mail,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ExternalLink,
  Copy,
  Download,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Sparkles,
} from "lucide-react";
import { LinkedInIcon, InstagramIcon } from "./brand-icons";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import type { Platform, Publication } from "@/lib/supabase/types";
import { PLATFORMS } from "@/lib/platforms";

const ICONS: Record<Platform, React.ComponentType<{ className?: string }>> = {
  blog: Globe,
  medium: Send,
  substack: Mail,
  linkedin: LinkedInIcon,
  instagram: InstagramIcon,
};

interface BrandStyle {
  tint: string; // background tint for icon tile
  iconColor: string; // icon foreground color
  ring: string; // optional border accent
}

const BRAND_STYLES: Record<Platform, BrandStyle> = {
  blog: {
    tint: "bg-[var(--color-accent)]/10",
    iconColor: "text-[var(--color-accent)]",
    ring: "ring-[var(--color-accent)]/20",
  },
  medium: {
    tint: "bg-emerald-500/10",
    iconColor: "text-emerald-700 dark:text-emerald-400",
    ring: "ring-emerald-500/20",
  },
  substack: {
    tint: "bg-orange-500/10",
    iconColor: "text-orange-600 dark:text-orange-400",
    ring: "ring-orange-500/20",
  },
  linkedin: {
    tint: "bg-[#0A66C2]/10",
    iconColor: "text-[#0A66C2]",
    ring: "ring-[#0A66C2]/20",
  },
  instagram: {
    tint: "bg-gradient-to-br from-pink-500/15 via-orange-400/15 to-yellow-400/15",
    iconColor: "text-pink-600 dark:text-pink-400",
    ring: "ring-pink-500/20",
  },
};

const CHAR_LIMITS: Partial<Record<Platform, number>> = {
  linkedin: 3000,
};

interface CaptionResponse {
  caption: string;
  substack_body?: string;
  tweet_thread?: string[] | string;
  char_count?: number;
  warnings?: string[];
}

export interface PlatformCardHandle {
  publish: () => Promise<{ ok: boolean; error?: string }>;
}

interface Props {
  platform: Platform;
  postId: string;
  publication?: Publication;
  configured: boolean;
  onComplete: () => void;
  externalBusy?: boolean;
  onStatusChange?: (status: "idle" | "publishing" | "done" | "error", error?: string) => void;
}

export function PlatformCard({
  platform,
  postId,
  publication,
  configured,
  onComplete,
  externalBusy,
  onStatusChange,
}: Props) {
  const meta = PLATFORMS[platform];
  const Icon = ICONS[platform];
  const brand = BRAND_STYLES[platform];

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [linkedinDraft, setLinkedinDraft] = useState<{ text: string; composerUrl: string } | null>(
    null
  );

  // Caption state
  const [caption, setCaption] = useState<CaptionResponse | null>(null);
  const [captionLoading, setCaptionLoading] = useState(true);
  const [captionUnavailable, setCaptionUnavailable] = useState(false);
  const [substackOpen, setSubstackOpen] = useState(false);
  const fetchedRef = useRef(false);

  const loadCaption = useCallback(
    async (regenerate = false) => {
      setCaptionLoading(true);
      setCaptionUnavailable(false);
      try {
        const res = await fetch("/api/ai/caption", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ postId, platform, regenerate }),
        });
        if (res.status === 404) {
          setCaptionUnavailable(true);
          setCaption(null);
          return;
        }
        if (!res.ok) {
          throw new Error(`Caption ${res.status}`);
        }
        const json = (await res.json()) as CaptionResponse;
        setCaption(json);
      } catch {
        setCaptionUnavailable(true);
        setCaption(null);
      } finally {
        setCaptionLoading(false);
      }
    },
    [postId, platform]
  );

  useEffect(() => {
    if (fetchedRef.current) return;
    fetchedRef.current = true;
    void loadCaption(false);
  }, [loadCaption]);

  const publishCallable = useCallback(async (): Promise<{ ok: boolean; error?: string }> => {
    setBusy(true);
    setError(null);
    setLinkedinDraft(null);
    onStatusChange?.("publishing");
    try {
      const res = await fetch(`/api/publish/${platform}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json.error ?? "Publish failed");
      }

      if (platform === "linkedin" && json.text && json.composerUrl) {
        setLinkedinDraft({ text: json.text, composerUrl: json.composerUrl });
        try {
          await navigator.clipboard.writeText(json.text);
        } catch {
          // ignore clipboard errors
        }
        try {
          window.open(json.composerUrl, "_blank", "noopener,noreferrer");
        } catch {
          // ignore popup blocker
        }
      } else if (platform === "instagram" && json.downloadUrl) {
        window.open(json.downloadUrl, "_blank", "noopener,noreferrer");
      } else if (json.url) {
        window.open(json.url, "_blank", "noopener,noreferrer");
      }

      onStatusChange?.("done");
      onComplete();
      return { ok: true };
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Unknown error";
      setError(msg);
      onStatusChange?.("error", msg);
      return { ok: false, error: msg };
    } finally {
      setBusy(false);
    }
  }, [platform, postId, onComplete, onStatusChange]);

  const status = publication?.status;
  const isDone = status === "published" || status === "sent" || status === "manual";

  const isTwitter = (platform as string) === "twitter";

  const charLimit = CHAR_LIMITS[platform];
  const captionChars = caption?.char_count ?? caption?.caption?.length ?? 0;
  const overLimit = charLimit ? captionChars > charLimit : false;

  const effectiveBusy = busy || !!externalBusy;

  return (
    <div
      className={`rounded-[var(--radius)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-sm flex flex-col`}
    >
      {/* Header */}
      <div
        className={`flex items-start justify-between gap-3 p-5 rounded-t-[var(--radius)] ${brand.tint}`}
      >
        <div className="flex items-start gap-3 min-w-0">
          <div
            className={`rounded-md bg-[var(--color-surface)] p-2.5 ring-1 ${brand.ring} shrink-0`}
          >
            <Icon className={`h-6 w-6 ${brand.iconColor}`} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-serif font-semibold text-lg text-[var(--color-fg)] truncate">
                {meta.name}
              </h3>
              {status && <Badge tone={statusTone(status)}>{statusLabel(status)}</Badge>}
              {!configured && <Badge tone="warning">Setup needed</Badge>}
              {isTwitter && <Badge tone="info">Coming soon</Badge>}
            </div>
            <p className="text-xs text-[var(--color-muted)] mt-0.5 line-clamp-2">
              {meta.description}
            </p>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="p-5 flex flex-col gap-4 flex-1">
        {!configured && (
          <div className="flex items-start gap-2 rounded-md bg-[var(--color-muted-bg)] p-3 text-xs">
            <AlertCircle className="h-4 w-4 text-[var(--color-warning)] shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="text-[var(--color-fg)]">
                Setup needed.{" "}
                <Link
                  href="/settings"
                  className="underline font-medium text-[var(--color-fg)]"
                >
                  Go to settings →
                </Link>
              </p>
            </div>
          </div>
        )}

        {/* Caption preview pane */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <div className="inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-[var(--color-muted)]">
              <Sparkles className="h-3 w-3" />
              AI caption
            </div>
            {!captionUnavailable && (
              <button
                type="button"
                onClick={() => loadCaption(true)}
                disabled={captionLoading}
                className="inline-flex items-center gap-1 text-xs text-[var(--color-muted)] hover:text-[var(--color-fg)] disabled:opacity-50"
                aria-label="Regenerate caption"
              >
                <RefreshCw
                  className={`h-3 w-3 ${captionLoading ? "animate-spin" : ""}`}
                />
                Regenerate
              </button>
            )}
          </div>

          <div
            className={`rounded-md bg-[var(--color-muted-bg)] p-3 min-h-[5.5rem] ${
              captionLoading ? "animate-pulse" : ""
            }`}
          >
            {captionLoading ? (
              <CaptionSkeleton />
            ) : captionUnavailable ? (
              <p className="text-sm text-[var(--color-muted)] italic">
                Caption unavailable. You can still publish below.
              </p>
            ) : caption ? (
              <p className="font-serif text-sm leading-relaxed text-[var(--color-fg)] whitespace-pre-wrap">
                {caption.caption}
              </p>
            ) : null}
          </div>

          {/* Character count + warnings */}
          {!captionLoading && !captionUnavailable && caption && (
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                {charLimit && (
                  <span
                    className={
                      overLimit
                        ? "text-[var(--color-danger)] font-medium"
                        : "text-[var(--color-muted)]"
                    }
                  >
                    {captionChars.toLocaleString()} / {charLimit.toLocaleString()} chars
                  </span>
                )}
                {!charLimit && captionChars > 0 && (
                  <span className="text-[var(--color-muted)]">
                    {captionChars.toLocaleString()} chars
                  </span>
                )}
              </div>
              {caption.warnings && caption.warnings.length > 0 && (
                <span className="text-[var(--color-warning)] text-right">
                  {caption.warnings[0]}
                </span>
              )}
            </div>
          )}

          {/* Substack long-form body */}
          {platform === "substack" && caption?.substack_body && (
            <div className="rounded-md border border-[var(--color-border)] overflow-hidden">
              <button
                type="button"
                onClick={() => setSubstackOpen((v) => !v)}
                className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium text-[var(--color-fg)] hover:bg-[var(--color-muted-bg)] transition-colors"
                aria-expanded={substackOpen}
              >
                <span>Long-form Substack body</span>
                {substackOpen ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
              {substackOpen && (
                <div className="max-h-64 overflow-y-auto bg-[var(--color-muted-bg)] p-3 text-sm font-serif leading-relaxed whitespace-pre-wrap border-t border-[var(--color-border)]">
                  {caption.substack_body}
                </div>
              )}
            </div>
          )}

          {/* X / Twitter thread preview */}
          {isTwitter && caption?.tweet_thread && (
            <div className="rounded-md border border-[var(--color-border)] p-3 bg-[var(--color-muted-bg)]">
              <p className="text-xs uppercase tracking-wider text-[var(--color-muted)] mb-2 inline-flex items-center gap-1.5">
                <span aria-hidden="true" className="font-bold">X</span> Thread preview
              </p>
              <ol className="text-sm font-serif leading-relaxed space-y-2 list-decimal list-inside text-[var(--color-fg)]">
                {(Array.isArray(caption.tweet_thread)
                  ? caption.tweet_thread
                  : String(caption.tweet_thread).split("\n").filter(Boolean)
                ).map((tweet, i) => (
                  <li key={i} className="pl-1">
                    {tweet}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>

        {/* Error display */}
        {error && (
          <div className="flex items-start gap-2 rounded-md bg-[var(--color-danger)]/5 border border-[var(--color-danger)]/20 p-3 text-xs text-[var(--color-danger)]">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {linkedinDraft && (
          <div className="rounded-md bg-[var(--color-muted-bg)] p-3">
            <p className="text-xs text-[var(--color-muted)] mb-2">
              Formatted text copied to your clipboard. Paste it into the LinkedIn composer.
            </p>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => navigator.clipboard.writeText(linkedinDraft.text)}
              >
                <Copy className="h-3.5 w-3.5" /> Copy again
              </Button>
              <Button
                size="sm"
                onClick={() =>
                  window.open(linkedinDraft.composerUrl, "_blank", "noopener,noreferrer")
                }
              >
                <ExternalLink className="h-3.5 w-3.5" /> Open LinkedIn
              </Button>
            </div>
          </div>
        )}

        {publication?.external_url && (
          <a
            href={publication.external_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-[var(--color-muted)] hover:text-[var(--color-fg)] self-start"
          >
            <ExternalLink className="h-3 w-3" /> View on {meta.name}
          </a>
        )}

        {/* Bottom action */}
        <div className="mt-auto pt-2">
          {isTwitter ? (
            <Button size="md" variant="outline" disabled className="w-full">
              Coming soon
            </Button>
          ) : (
            <Button
              size="md"
              variant={isDone ? "outline" : "primary"}
              disabled={effectiveBusy || !configured}
              onClick={publishCallable}
              className="w-full"
            >
              {busy ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Sending...
                </>
              ) : isDone ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Re-publish to {meta.name}
                </>
              ) : (
                publishLabel(platform, meta.name)
              )}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function CaptionSkeleton() {
  return (
    <div className="space-y-2">
      <div className="h-3 rounded bg-[var(--color-border)]/60 w-11/12" />
      <div className="h-3 rounded bg-[var(--color-border)]/60 w-10/12" />
      <div className="h-3 rounded bg-[var(--color-border)]/60 w-9/12" />
    </div>
  );
}

function publishLabel(p: Platform, name: string) {
  switch (p) {
    case "blog":
      return (
        <>
          <Send className="h-3.5 w-3.5" /> Publish to {name}
        </>
      );
    case "medium":
      return (
        <>
          <Send className="h-3.5 w-3.5" /> Send to {name}
        </>
      );
    case "substack":
      return (
        <>
          <Mail className="h-3.5 w-3.5" /> Email to {name}
        </>
      );
    case "linkedin":
      return (
        <>
          <Copy className="h-3.5 w-3.5" /> Send to {name}
        </>
      );
    case "instagram":
      return (
        <>
          <Download className="h-3.5 w-3.5" /> Build carousel
        </>
      );
  }
}

function statusTone(s: string) {
  switch (s) {
    case "published":
      return "success" as const;
    case "sent":
      return "info" as const;
    case "manual":
      return "neutral" as const;
    case "failed":
      return "danger" as const;
    default:
      return "neutral" as const;
  }
}

function statusLabel(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
