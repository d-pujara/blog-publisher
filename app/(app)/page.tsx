import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { DashboardHero, type DashboardStats } from "@/components/dashboard-hero";
import { PostCard } from "@/components/post-card";
import { stripHtml } from "@/lib/utils";
import type { Post, Publication } from "@/lib/supabase/types";

export const dynamic = "force-dynamic";

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function computeStreak(posts: Pick<Post, "updated_at">[]): number {
  if (posts.length === 0) return 0;
  const days = new Set<string>();
  for (const p of posts) {
    if (p.updated_at) days.add(p.updated_at.slice(0, 10));
  }
  const today = new Date();
  let streak = 0;
  let started = false;
  for (let i = 0; i < 365; i++) {
    const d = new Date(today);
    d.setUTCDate(today.getUTCDate() - i);
    const key = d.toISOString().slice(0, 10);
    if (days.has(key)) {
      streak++;
      started = true;
    } else if (started) {
      break;
    } else if (i >= 1) {
      break;
    }
  }
  return streak;
}

function topTagsFor(posts: Post[], limit: number): { tag: string; count: number }[] {
  const freq = new Map<string, number>();
  for (const p of posts) {
    for (const t of p.tags ?? []) {
      if (!t) continue;
      freq.set(t, (freq.get(t) ?? 0) + 1);
    }
  }
  return Array.from(freq.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    // Layout already redirects, but TS narrowing wants the guard.
    return null;
  }

  // Posts authored by the current user, newest-edit first.
  const { data: postsData } = await supabase
    .from("posts")
    .select("*")
    .eq("author_id", user.id)
    .order("updated_at", { ascending: false });

  const posts = (postsData ?? []) as Post[];
  const postIds = posts.map((p) => p.id);

  // Publication rows for the user's posts only — group + count successful ones.
  const pubCounts = new Map<string, number>();
  if (postIds.length > 0) {
    const { data: pubsData } = await supabase
      .from("publications")
      .select("post_id, platform, status")
      .in("post_id", postIds);
    for (const p of (pubsData ?? []) as Pick<
      Publication,
      "post_id" | "platform" | "status"
    >[]) {
      if (p.status === "published" || p.status === "sent") {
        pubCounts.set(p.post_id, (pubCounts.get(p.post_id) ?? 0) + 1);
      }
    }
  }

  // Settings (just voice_updated_at for freshness).
  const { data: settings } = await supabase
    .from("settings")
    .select("voice_updated_at")
    .eq("user_id", user.id)
    .maybeSingle();

  // Derived stats — same shape as /api/me/stats so DashboardHero can render.
  const total_posts = posts.length;
  const published_posts = posts.filter((p) => p.status === "published").length;
  const draft_posts = posts.filter((p) => p.status === "draft").length;
  const total_words = posts.reduce(
    (sum, p) => sum + countWords(stripHtml(p.content_html ?? "")),
    0
  );

  let voice_freshness_days: number | null = null;
  if (settings?.voice_updated_at) {
    const ms = Date.now() - new Date(settings.voice_updated_at).getTime();
    voice_freshness_days = Math.max(0, Math.floor(ms / (1000 * 60 * 60 * 24)));
  }

  const stats: DashboardStats = {
    total_posts,
    published_posts,
    draft_posts,
    total_words,
    streak_days: computeStreak(posts),
    voice_freshness_days,
    top_tags: topTagsFor(posts, 10),
  };

  const drafts = posts.filter((p) => p.status === "draft");
  const published = posts.filter((p) => p.status === "published");
  const hasPosts = total_posts > 0;

  return (
    <div className="mx-auto max-w-4xl p-8">
      {/* Header */}
      <header className="mb-8 flex items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-semibold leading-tight tracking-tight text-[var(--color-fg)]">
            Your essays
          </h1>
          <p className="mt-1 text-sm text-[var(--color-muted)]">
            Drafts and published pieces
          </p>
        </div>
        <Link href="/editor/new">
          <Button>New post</Button>
        </Link>
      </header>

      {/* Hero stats — show even at zero so the user sees the shape. */}
      <div className="mb-10">
        <DashboardHero stats={hasPosts ? stats : null} />
      </div>

      {!hasPosts ? (
        // Centered first-run empty state.
        <div className="mx-auto mt-8 max-w-md p-12 text-center">
          <h2 className="font-serif text-3xl font-semibold leading-tight tracking-tight text-[var(--color-fg)]">
            Your blank page awaits.
          </h2>
          <p className="mt-3 text-sm text-[var(--color-muted)]">
            Start writing. Publish to every platform from one editor.
          </p>
          <div className="mt-6">
            <Link href="/editor/new">
              <Button size="lg">Start your first essay</Button>
            </Link>
          </div>
          <p className="mt-6 text-xs italic text-[var(--color-muted)]">
            Voice fingerprinting kicks in after a few posts.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-10">
          {drafts.length > 0 && (
            <section>
              <h2 className="mb-3 font-serif text-xl font-semibold tracking-tight text-[var(--color-fg)]">
                Drafts
              </h2>
              <div className="flex flex-col gap-3">
                {drafts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    publicationCount={pubCounts.get(post.id) ?? 0}
                  />
                ))}
              </div>
            </section>
          )}

          <section>
            <h2 className="mb-3 font-serif text-xl font-semibold tracking-tight text-[var(--color-fg)]">
              Published
            </h2>
            {published.length > 0 ? (
              <div className="flex flex-col gap-3">
                {published.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    publicationCount={pubCounts.get(post.id) ?? 0}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-[var(--radius)] border border-dashed border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
                <p className="font-serif text-lg text-[var(--color-fg)]">
                  Nothing published yet.
                </p>
                <p className="mt-1 text-sm text-[var(--color-muted)]">
                  Finish a draft and ship it to your blog, Medium, Substack, or
                  socials.
                </p>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
