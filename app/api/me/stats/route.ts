import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { stripHtml } from "@/lib/utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Common English stopwords (~50). Used to filter "top words" so we surface
// the user's distinctive vocabulary, not "the/a/and/of/...".
const STOPWORDS = new Set([
  "the", "a", "an", "and", "or", "but", "if", "then", "to", "of", "in", "on",
  "at", "by", "for", "with", "from", "as", "is", "are", "was", "were", "be",
  "been", "being", "am", "do", "does", "did", "have", "has", "had", "having",
  "i", "you", "he", "she", "it", "we", "they", "me", "him", "her", "us",
  "them", "my", "your", "his", "their", "our", "this", "that", "these",
  "those", "so", "not", "no", "yes", "all", "any", "some", "more", "most",
  "very", "just", "out", "up", "down", "into", "than", "what", "who",
  "when", "where", "why", "how", "which", "there", "here", "also", "about",
]);

interface PostRow {
  id: string;
  status: "draft" | "published" | "archived";
  content_html: string;
  tags: string[] | null;
  updated_at: string;
}

interface Stats {
  total_posts: number;
  published_posts: number;
  draft_posts: number;
  total_words: number;
  top_words: { word: string; count: number }[];
  top_tags: { tag: string; count: number }[];
  streak_days: number;
  voice_freshness_days: number | null;
}

function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

function topWords(posts: PostRow[], limit: number): { word: string; count: number }[] {
  const freq = new Map<string, number>();
  for (const p of posts) {
    const text = stripHtml(p.content_html ?? "").toLowerCase();
    // Extract word tokens — letters + apostrophes only, 3+ chars
    const tokens = text.match(/[a-z][a-z']{2,}/g) ?? [];
    for (const raw of tokens) {
      const word = raw.replace(/^'+|'+$/g, "");
      if (word.length < 3) continue;
      if (STOPWORDS.has(word)) continue;
      freq.set(word, (freq.get(word) ?? 0) + 1);
    }
  }
  return Array.from(freq.entries())
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

function topTags(posts: PostRow[], limit: number): { tag: string; count: number }[] {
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

function isoDate(ts: string): string {
  // YYYY-MM-DD in UTC. Good enough for streak grouping.
  return ts.slice(0, 10);
}

function computeStreak(posts: PostRow[]): number {
  if (posts.length === 0) return 0;
  const days = new Set<string>();
  for (const p of posts) {
    if (p.updated_at) days.add(isoDate(p.updated_at));
  }
  // Walk back from today; count consecutive days that have at least one
  // updated post. Allow the streak to start either today or yesterday so a
  // user who wrote yesterday but not yet today still sees their streak.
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
      // No activity today AND no activity yesterday → no current streak
      break;
    }
  }
  return streak;
}

export async function GET(_request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: postsData, error: postsError } = await supabase
    .from("posts")
    .select("id, status, content_html, tags, updated_at")
    .eq("author_id", user.id);

  if (postsError) {
    return NextResponse.json({ error: postsError.message }, { status: 500 });
  }

  const posts = (postsData ?? []) as PostRow[];

  const { data: settings } = await supabase
    .from("settings")
    .select("voice_updated_at")
    .eq("user_id", user.id)
    .maybeSingle();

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

  const stats: Stats = {
    total_posts,
    published_posts,
    draft_posts,
    total_words,
    top_words: topWords(posts, 12),
    top_tags: topTags(posts, 10),
    streak_days: computeStreak(posts),
    voice_freshness_days,
  };

  return NextResponse.json(stats);
}
