"use client";

import Link from "next/link";
import { Pencil, Send, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatDate, stripHtml } from "@/lib/utils";
import type { Post } from "@/lib/supabase/types";

interface PostCardProps {
  post: Post;
  publicationCount: number;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

// Stop link navigation when an inner action button is clicked so users can
// reach Edit/Distribute/View without the wrapping card swallowing the click.
function stopCardNav(e: React.MouseEvent) {
  e.stopPropagation();
}

export function PostCard({ post, publicationCount }: PostCardProps) {
  const title = post.title?.trim() || "Untitled";
  const initial = title.charAt(0).toUpperCase();
  const words = countWords(stripHtml(post.content_html ?? ""));

  const statusTone =
    post.status === "published"
      ? "success"
      : post.status === "archived"
        ? "neutral"
        : "warning";

  return (
    <Link
      href={`/editor/${post.id}`}
      className="group block rounded-[var(--radius)]"
    >
      <article className="flex items-center gap-4 rounded-[var(--radius)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 transition-colors hover:bg-[var(--color-muted-bg)]">
        {/* Cover / placeholder */}
        {post.cover_image_url ? (
          <div className="relative h-20 w-20 flex-shrink-0 overflow-hidden rounded-[calc(var(--radius)-2px)] bg-[var(--color-muted-bg)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={post.cover_image_url}
              alt=""
              className="h-full w-full object-cover"
            />
          </div>
        ) : (
          <div className="flex h-20 w-20 flex-shrink-0 items-center justify-center rounded-[calc(var(--radius)-2px)] bg-[var(--color-muted-bg)] text-[var(--color-muted)]">
            <span className="font-serif text-3xl font-semibold leading-none">
              {initial}
            </span>
          </div>
        )}

        {/* Main column */}
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h3 className="font-serif text-lg font-semibold leading-snug text-[var(--color-fg)] line-clamp-2">
            {title}
          </h3>
          {post.subtitle && (
            <p className="text-sm text-[var(--color-muted)] line-clamp-1">
              {post.subtitle}
            </p>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--color-muted)]">
            <span>{formatDate(post.updated_at)}</span>
            <span aria-hidden>·</span>
            <span>
              {words.toLocaleString("en-US")} {words === 1 ? "word" : "words"}
            </span>
            <span aria-hidden>·</span>
            <Badge tone={statusTone}>{post.status}</Badge>
            {publicationCount > 0 && (
              <>
                <span aria-hidden>·</span>
                <span>
                  {publicationCount} platform{publicationCount === 1 ? "" : "s"}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Hover actions */}
        <div className="flex flex-shrink-0 items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
          <Link
            href={`/editor/${post.id}`}
            onClick={stopCardNav}
            aria-label="Edit"
            title="Edit"
          >
            <Button size="sm" variant="ghost">
              <Pencil className="h-3.5 w-3.5" />
            </Button>
          </Link>
          <Link
            href={`/editor/${post.id}/distribute`}
            onClick={stopCardNav}
            aria-label="Distribute"
            title="Distribute"
          >
            <Button size="sm" variant="ghost">
              <Send className="h-3.5 w-3.5" />
            </Button>
          </Link>
          {post.status === "published" && post.slug && (
            <Link
              href={`/blog/${post.slug}`}
              target="_blank"
              rel="noreferrer"
              onClick={stopCardNav}
              aria-label="View"
              title="View"
            >
              <Button size="sm" variant="ghost">
                <ExternalLink className="h-3.5 w-3.5" />
              </Button>
            </Link>
          )}
        </div>
      </article>
    </Link>
  );
}
