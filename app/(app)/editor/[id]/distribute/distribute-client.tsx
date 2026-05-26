"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, AlertCircle } from "lucide-react";
import { PlatformCard } from "@/components/platform-card";
import { InstagramPreview } from "@/components/instagram-preview";
import type { Post, Publication, Settings, Platform } from "@/lib/supabase/types";
import { PLATFORM_ORDER, PLATFORMS } from "@/lib/platforms";
import { htmlToInstagramSlides } from "@/lib/formatters/html-to-instagram";

interface Props {
  post: Post;
  initialPublications: Publication[];
  settings: Settings | null;
}

export function DistributeClient({ post, initialPublications, settings }: Props) {
  const router = useRouter();
  const [publications] = useState<Publication[]>(initialPublications);

  function configuredFor(p: Platform): boolean {
    if (p === "blog") return true;
    if (p === "linkedin") return true; // deeplink, no config needed
    if (p === "medium") return !!(settings?.medium_token && settings.medium_user_id);
    if (p === "substack") return !!(settings?.substack_post_email && settings.resend_from_email);
    if (p === "instagram") return true; // generates carousel; IG Graph publish is optional
    return false;
  }

  const slides = htmlToInstagramSlides(post.content_html, {
    title: post.title || "Untitled",
    subtitle: post.subtitle,
    authorName: settings?.blog_author_name ?? undefined,
  });

  const pubByPlatform = new Map(publications.map((p) => [p.platform, p]));

  return (
    <div className="mx-auto max-w-3xl p-8">
      <div className="flex items-center justify-between mb-6">
        <Link
          href={`/editor/${post.id}`}
          className="inline-flex items-center gap-1 text-sm text-[var(--color-muted)] hover:text-[var(--color-fg)]"
        >
          <ArrowLeft className="h-4 w-4" /> Back to editor
        </Link>
      </div>

      <div className="mb-8">
        <h1 className="text-2xl font-semibold tracking-tight mb-1">Distribute</h1>
        <p className="text-sm text-[var(--color-muted)]">
          <span className="font-medium text-[var(--color-fg)]">{post.title || "Untitled"}</span>
          {post.subtitle && <> — {post.subtitle}</>}
        </p>
      </div>

      {(!settings?.medium_token && !settings?.substack_post_email) && (
        <div className="mb-6 flex items-start gap-3 rounded-[var(--radius)] border border-[var(--color-warning)]/30 bg-[var(--color-warning)]/5 p-4 text-sm">
          <AlertCircle className="h-5 w-5 text-[var(--color-warning)] shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-medium">No platforms configured yet</p>
            <p className="text-[var(--color-muted)] mt-0.5">
              Add API tokens in{" "}
              <Link href="/settings" className="underline">
                settings
              </Link>{" "}
              to unlock auto-publishing.
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3 mb-8">
        {PLATFORM_ORDER.map((p) => (
          <PlatformCard
            key={p}
            platform={p}
            postId={post.id}
            publication={pubByPlatform.get(p)}
            configured={configuredFor(p)}
            onComplete={() => router.refresh()}
          />
        ))}
      </div>

      <div className="rounded-[var(--radius)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
        <h3 className="text-sm font-semibold mb-1">Instagram carousel preview</h3>
        <p className="text-xs text-[var(--color-muted)] mb-4">
          {slides.length} slides will be generated as 1080×1350 PNGs.
        </p>
        <InstagramPreview slides={slides} baseOgUrl={`/api/og/instagram/${post.id}`} />
      </div>
    </div>
  );
}
