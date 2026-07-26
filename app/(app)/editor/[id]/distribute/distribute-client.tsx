"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, XCircle, X } from "lucide-react";
import { PlatformCard } from "@/components/platform-card";
import { InstagramPreview } from "@/components/instagram-preview";
import {
  DistributeLaunchpad,
  type LaunchpadPlatform,
} from "@/components/distribute-launchpad";
import type { Post, Publication, Settings, Platform } from "@/lib/supabase/types";
import { PLATFORM_ORDER, PLATFORMS } from "@/lib/platforms";
import { htmlToInstagramSlides } from "@/lib/formatters/html-to-instagram";

interface Props {
  post: Post;
  initialPublications: Publication[];
  settings: Settings | null;
}

interface Toast {
  id: number;
  platform: Platform;
  ok: boolean;
  message: string;
}

export function DistributeClient({ post, initialPublications, settings }: Props) {
  const router = useRouter();
  const [publications] = useState<Publication[]>(initialPublications);
  const [selected, setSelected] = useState<Record<Platform, boolean>>(() => {
    const initial: Partial<Record<Platform, boolean>> = {};
    for (const p of PLATFORM_ORDER) initial[p] = configuredForInitial(p, settings);
    return initial as Record<Platform, boolean>;
  });
  const [launching, setLaunching] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | undefined>();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastIdRef = useRef(0);

  function configuredFor(p: Platform): boolean {
    if (p === "blog") return true;
    if (p === "linkedin") return true;
    if (p === "medium") return !!(settings?.medium_token && settings.medium_user_id);
    if (p === "substack")
      return !!(settings?.substack_post_email && settings.resend_from_email);
    if (p === "instagram") return true;
    return false;
  }

  const slides = useMemo(
    () =>
      htmlToInstagramSlides(post.content_html, {
        title: post.title || "Untitled",
        subtitle: post.subtitle,
        authorName: settings?.blog_author_name ?? undefined,
      }),
    [post.content_html, post.title, post.subtitle, settings?.blog_author_name]
  );

  const pubByPlatform = useMemo(
    () => new Map(publications.map((p) => [p.platform, p])),
    [publications]
  );

  const launchpadPlatforms: LaunchpadPlatform[] = PLATFORM_ORDER.map((p) => ({
    id: p,
    label: PLATFORMS[p].name,
    selected: !!selected[p] && configuredFor(p),
  }));

  function toggle(id: Platform, sel: boolean) {
    setSelected((prev) => ({ ...prev, [id]: sel }));
  }

  function pushToast(t: Omit<Toast, "id">) {
    toastIdRef.current += 1;
    const id = toastIdRef.current;
    setToasts((prev) => [...prev, { ...t, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((x) => x.id !== id));
    }, 5000);
  }

  async function launchAll() {
    const targets = PLATFORM_ORDER.filter(
      (p) => selected[p] && configuredFor(p) && (p as string) !== "twitter"
    );
    if (targets.length === 0) return;

    setLaunching(true);
    setProgress({ done: 0, total: targets.length });

    let done = 0;
    const results = await Promise.allSettled(
      targets.map(async (p) => {
        const res = await fetch(`/api/publish/${p}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ postId: post.id }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(json.error ?? `Publish to ${p} failed`);
        }
        // LinkedIn special handling: copy text to clipboard if returned
        if (p === "linkedin" && json.text) {
          try {
            await navigator.clipboard.writeText(json.text);
          } catch {
            // ignore
          }
          if (json.composerUrl) {
            try {
              window.open(json.composerUrl, "_blank", "noopener,noreferrer");
            } catch {
              // ignore popup blocker
            }
          }
        }
        return { platform: p, json };
      })
    );

    for (let i = 0; i < results.length; i++) {
      const platform = targets[i];
      const r = results[i];
      done++;
      setProgress({ done, total: targets.length });
      if (r.status === "fulfilled") {
        pushToast({
          platform,
          ok: true,
          message: `${PLATFORMS[platform].name} ${
            platform === "linkedin" ? "draft copied" : "sent"
          }`,
        });
      } else {
        const err = r.reason instanceof Error ? r.reason.message : "Unknown error";
        pushToast({ platform, ok: false, message: `${PLATFORMS[platform].name}: ${err}` });
      }
    }

    setLaunching(false);
    setProgress(undefined);
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-5xl px-6 py-8 lg:px-8">
      <div className="mb-6">
        <Link
          href={`/editor/${post.id}`}
          className="inline-flex items-center gap-1 text-sm text-[var(--color-muted)] hover:text-[var(--color-fg)] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" /> Back to editor
        </Link>
      </div>

      <DistributeLaunchpad
        postTitle={post.title || "Untitled"}
        platforms={launchpadPlatforms}
        onToggle={toggle}
        onLaunchAll={launchAll}
        launching={launching}
        progress={progress}
      />

      <div className="grid gap-4 grid-cols-1 lg:grid-cols-2 mb-8">
        {PLATFORM_ORDER.map((p) => (
          <PlatformCard
            key={p}
            platform={p}
            postId={post.id}
            publication={pubByPlatform.get(p)}
            configured={configuredFor(p)}
            externalBusy={launching && selected[p] && configuredFor(p)}
            onComplete={() => router.refresh()}
          />
        ))}
      </div>

      <div className="rounded-[var(--radius)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-sm">
        <h3 className="font-serif text-lg font-semibold mb-1">Instagram carousel preview</h3>
        <p className="text-xs text-[var(--color-muted)] mb-4">
          {slides.length} slides will be generated as 1080×1350 PNGs.
        </p>
        <InstagramPreview slides={slides} baseOgUrl={`/api/og/instagram/${post.id}`} />
      </div>

      {/* Toast stack */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`flex items-start gap-2 rounded-[var(--radius)] border shadow-md p-3 text-sm bg-[var(--color-surface)] ${
                t.ok
                  ? "border-[var(--color-success)]/30"
                  : "border-[var(--color-danger)]/30"
              }`}
            >
              {t.ok ? (
                <CheckCircle2 className="h-4 w-4 text-[var(--color-success)] shrink-0 mt-0.5" />
              ) : (
                <XCircle className="h-4 w-4 text-[var(--color-danger)] shrink-0 mt-0.5" />
              )}
              <p className="flex-1 text-[var(--color-fg)]">{t.message}</p>
              <button
                onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
                className="text-[var(--color-muted)] hover:text-[var(--color-fg)]"
                aria-label="Dismiss"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function configuredForInitial(p: Platform, settings: Settings | null): boolean {
  if (p === "blog") return true;
  if (p === "linkedin") return true;
  if (p === "medium") return !!(settings?.medium_token && settings.medium_user_id);
  if (p === "substack")
    return !!(settings?.substack_post_email && settings.resend_from_email);
  if (p === "instagram") return true;
  return false;
}
