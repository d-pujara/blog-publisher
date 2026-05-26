import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prepareInstagramPost } from "@/lib/platforms/instagram";
import { recordPublication, siteUrl } from "@/lib/publish-helpers";
import { canonicalBlogUrl } from "@/lib/platforms/blog";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { postId } = (await request.json()) as { postId: string };

  const [{ data: post }, { data: settings }] = await Promise.all([
    supabase.from("posts").select("*").eq("id", postId).eq("author_id", user.id).single(),
    supabase.from("settings").select("*").eq("user_id", user.id).single(),
  ]);
  if (!post) return NextResponse.json({ error: "Post not found" }, { status: 404 });

  const prepared = prepareInstagramPost({
    title: post.title || "Untitled",
    subtitle: post.subtitle,
    authorName: settings?.blog_author_name ?? undefined,
    contentHtml: post.content_html,
    excerpt: post.excerpt,
    tags: post.tags,
    canonicalUrl: canonicalBlogUrl(siteUrl(), post.slug),
  });

  await recordPublication(supabase, {
    postId,
    platform: "instagram",
    status: "manual",
    payload: { slides: prepared.slides.length, caption: prepared.caption },
  });

  return NextResponse.json({
    downloadUrl: `/api/instagram/${postId}/download`,
    slides: prepared.slides.length,
    caption: prepared.caption,
  });
}
