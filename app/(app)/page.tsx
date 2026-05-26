import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Plus, ExternalLink, Pencil, Send } from "lucide-react";
import { formatDate } from "@/lib/utils";
import type { Post, Publication } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: posts } = await supabase
    .from("posts")
    .select("*")
    .order("updated_at", { ascending: false });

  const { data: publications } = await supabase
    .from("publications")
    .select("post_id, platform, status");

  const pubsByPost = new Map<string, Publication[]>();
  for (const p of (publications ?? []) as Publication[]) {
    if (!pubsByPost.has(p.post_id)) pubsByPost.set(p.post_id, []);
    pubsByPost.get(p.post_id)!.push(p);
  }

  const list = (posts ?? []) as Post[];

  return (
    <div className="mx-auto max-w-4xl p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Posts</h1>
          <p className="text-sm text-[var(--color-muted)] mt-1">
            Write once. Publish to every platform.
          </p>
        </div>
        <Link href="/editor/new">
          <Button>
            <Plus className="h-4 w-4" /> New post
          </Button>
        </Link>
      </div>

      {list.length === 0 ? (
        <div className="rounded-[var(--radius)] border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-12 text-center">
          <p className="text-sm text-[var(--color-muted)] mb-4">
            No posts yet. Start your first essay.
          </p>
          <Link href="/editor/new">
            <Button>
              <Plus className="h-4 w-4" /> Create post
            </Button>
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {list.map((post) => {
            const pubs = pubsByPost.get(post.id) ?? [];
            return (
              <div
                key={post.id}
                className="group flex items-center justify-between gap-4 rounded-[var(--radius)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4 hover:bg-[var(--color-muted-bg)] transition-colors"
              >
                <Link href={`/editor/${post.id}`} className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <h2 className="font-medium truncate">{post.title || "Untitled"}</h2>
                    <Badge tone={post.status === "published" ? "success" : "neutral"}>
                      {post.status}
                    </Badge>
                  </div>
                  <p className="text-xs text-[var(--color-muted)]">
                    Updated {formatDate(post.updated_at)}
                    {pubs.length > 0 && (
                      <>
                        {" · "}
                        Published to {pubs.filter((p) => p.status !== "failed").length} platform
                        {pubs.length === 1 ? "" : "s"}
                      </>
                    )}
                  </p>
                </Link>
                <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Link href={`/editor/${post.id}`}>
                    <Button size="sm" variant="ghost">
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                  <Link href={`/editor/${post.id}/distribute`}>
                    <Button size="sm" variant="ghost">
                      <Send className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                  {post.status === "published" && (
                    <Link href={`/blog/${post.slug}`} target="_blank">
                      <Button size="sm" variant="ghost">
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Button>
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
