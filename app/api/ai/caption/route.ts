import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { generateCaption, type CaptionResponse } from "@/lib/ai/captions";
import { siteUrl } from "@/lib/publish-helpers";
import type { Platform, VoiceProfile } from "@/lib/supabase/types";

export const runtime = "nodejs";
export const maxDuration = 60;

const PLATFORMS = ["blog", "medium", "substack", "linkedin", "instagram", "twitter"] as const;

const BodySchema = z.object({
  postId: z.string().uuid(),
  platform: z.enum(PLATFORMS),
  regenerate: z.boolean().optional(),
});

// Module-scope in-memory cache. Keyed by user + post + platform + post.updated_at
// so any edit to the post invalidates automatically. TTL is a hard cap.
type CacheEntry = { value: CaptionResponse; expires: number };
const CACHE = new Map<string, CacheEntry>();
const TTL_MS = 60 * 60 * 1000; // 1 hour

function cacheKey(userId: string, postId: string, platform: string, updatedAt: string): string {
  return `${userId}:${postId}:${platform}:${updatedAt}`;
}

function readCache(key: string): CaptionResponse | null {
  const hit = CACHE.get(key);
  if (!hit) return null;
  if (hit.expires < Date.now()) {
    CACHE.delete(key);
    return null;
  }
  return hit.value;
}

function writeCache(key: string, value: CaptionResponse): void {
  CACHE.set(key, { value, expires: Date.now() + TTL_MS });
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: `Invalid request: ${parsed.error.issues.map((i) => i.message).join(", ")}` },
      { status: 400 }
    );
  }
  const { postId, platform, regenerate } = parsed.data;

  // Fetch post and settings in parallel
  const [postResult, settingsResult] = await Promise.all([
    supabase
      .from("posts")
      .select("title, subtitle, excerpt, content_html, tags, slug, updated_at")
      .eq("id", postId)
      .eq("author_id", user.id)
      .maybeSingle(),
    supabase
      .from("settings")
      .select("voice_profile, blog_author_name, blog_author_bio")
      .eq("user_id", user.id)
      .maybeSingle(),
  ]);

  if (postResult.error) {
    return NextResponse.json({ error: postResult.error.message }, { status: 500 });
  }
  if (!postResult.data) {
    return NextResponse.json({ error: "Post not found" }, { status: 404 });
  }

  const post = postResult.data as {
    title: string;
    subtitle: string | null;
    excerpt: string | null;
    content_html: string;
    tags: string[] | null;
    slug: string;
    updated_at: string;
  };

  const settings = settingsResult.data as {
    voice_profile: VoiceProfile | null;
    blog_author_name: string | null;
    blog_author_bio: string | null;
  } | null;

  const key = cacheKey(user.id, postId, platform, post.updated_at);
  if (!regenerate) {
    const cached = readCache(key);
    if (cached) {
      return NextResponse.json({ ...cached, cached: true });
    }
  }

  const canonicalUrl = `${siteUrl()}/blog/${post.slug}`;

  try {
    const response = await generateCaption({
      platform: platform as Platform | "twitter",
      post: {
        title: post.title,
        subtitle: post.subtitle,
        excerpt: post.excerpt,
        content_html: post.content_html,
        tags: post.tags ?? [],
        canonical_url: canonicalUrl,
      },
      voice: settings?.voice_profile ?? null,
      author: {
        name: settings?.blog_author_name ?? null,
        bio: settings?.blog_author_bio ?? null,
      },
    });

    writeCache(key, response);
    return NextResponse.json({ ...response, cached: false });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
