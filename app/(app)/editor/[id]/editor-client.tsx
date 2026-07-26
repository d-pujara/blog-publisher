"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Editor } from "@/components/editor";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Send, ArrowLeft } from "lucide-react";
import { slugify, readingTime, stripHtml } from "@/lib/utils";
import type { Post } from "@/lib/supabase/types";

const AUTOSAVE_MS = 1200;

export function EditorPageClient({ initialPost }: { initialPost: Post }) {
  const [post, setPost] = useState<Post>(initialPost);
  const [saving, setSaving] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const dirtyRef = useRef(false);
  const timerRef = useRef<number | null>(null);

  function patch<K extends keyof Post>(k: K, v: Post[K]) {
    setPost((p) => ({ ...p, [k]: v }));
    dirtyRef.current = true;
  }

  useEffect(() => {
    if (!dirtyRef.current) return;
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      void save();
    }, AUTOSAVE_MS);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [post.title, post.subtitle, post.excerpt, post.tags, post.content_html, post.cover_image_url]);

  async function save() {
    setSaving("saving");
    const slug = post.slug || slugify(post.title || "untitled");
    try {
      const res = await fetch(`/api/posts/${post.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: post.title,
          subtitle: post.subtitle,
          excerpt: post.excerpt,
          tags: post.tags,
          content_html: post.content_html,
          cover_image_url: post.cover_image_url,
          slug,
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      const { post: saved } = await res.json();
      setPost(saved);
      dirtyRef.current = false;
      setSaving("saved");
      window.setTimeout(() => setSaving("idle"), 1500);
    } catch (e) {
      console.error(e);
      setSaving("error");
    }
  }

  const wordCount = stripHtml(post.content_html).split(/\s+/).filter(Boolean).length;
  const minutes = readingTime(stripHtml(post.content_html));

  return (
    <div className="mx-auto max-w-3xl p-8 font-serif">
      <div className="flex items-center justify-between mb-6">
        <Link href="/" className="inline-flex items-center gap-1 text-sm text-[var(--color-muted)] hover:text-[var(--color-fg)]">
          <ArrowLeft className="h-4 w-4" /> All posts
        </Link>
        <div className="flex items-center gap-3 text-xs text-[var(--color-muted)]">
          <span>
            {wordCount} word{wordCount === 1 ? "" : "s"} · {minutes} min read
          </span>
          <SaveIndicator state={saving} />
          <Badge tone={post.status === "published" ? "success" : "neutral"}>{post.status}</Badge>
          <Link href={`/editor/${post.id}/distribute`}>
            <Button size="sm">
              <Send className="h-3.5 w-3.5" /> Distribute
            </Button>
          </Link>
        </div>
      </div>

      <div className="flex flex-col gap-3 mb-6">
        <Input
          value={post.title}
          onChange={(e) => patch("title", e.target.value)}
          placeholder="Title"
          className="h-auto !text-5xl font-bold font-serif tracking-tight leading-[1.1] border-none bg-transparent shadow-none px-0 focus-visible:ring-0 placeholder:text-[var(--color-muted)] placeholder:opacity-50"
        />
        <Input
          value={post.subtitle ?? ""}
          onChange={(e) => patch("subtitle", e.target.value || null)}
          placeholder="Subtitle (optional)"
          className="h-auto text-xl italic font-serif border-none bg-transparent shadow-none px-0 focus-visible:ring-0 text-[var(--color-muted)]"
        />
      </div>

      <Editor
        content={post.content_html}
        onChange={(html) => patch("content_html", html)}
        placeholder="Tell your story…"
        postId={post.id}
      />

      <details className="mt-10 rounded-[var(--radius)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
        <summary className="cursor-pointer text-sm font-medium text-[var(--color-muted)]">
          Post metadata
        </summary>
        <div className="mt-4 grid gap-3">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium">URL slug</label>
            <Input
              value={post.slug}
              onChange={(e) => patch("slug", slugify(e.target.value))}
              placeholder="my-post-slug"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium">Cover image URL</label>
            <Input
              value={post.cover_image_url ?? ""}
              onChange={(e) => patch("cover_image_url", e.target.value || null)}
              placeholder="https://…"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium">Excerpt</label>
            <Textarea
              value={post.excerpt ?? ""}
              onChange={(e) => patch("excerpt", e.target.value || null)}
              placeholder="Short summary used on social and the blog index"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium">Tags (comma-separated)</label>
            <Input
              value={post.tags.join(", ")}
              onChange={(e) =>
                patch(
                  "tags",
                  e.target.value
                    .split(",")
                    .map((t) => t.trim())
                    .filter(Boolean)
                )
              }
              placeholder="essays, product"
            />
          </div>
        </div>
      </details>
    </div>
  );
}

function SaveIndicator({ state }: { state: "idle" | "saving" | "saved" | "error" }) {
  if (state === "saving") return <span>Saving…</span>;
  if (state === "saved") return <span>Saved</span>;
  if (state === "error") return <span className="text-[var(--color-danger)]">Save failed</span>;
  return null;
}
