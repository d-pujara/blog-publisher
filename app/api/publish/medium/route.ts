import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { publishToMedium } from "@/lib/platforms/medium";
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
  if (!settings?.medium_token || !settings?.medium_user_id) {
    return NextResponse.json(
      { error: "Medium not configured. Add your integration token in Settings." },
      { status: 400 }
    );
  }

  try {
    const result = await publishToMedium({
      token: settings.medium_token,
      userId: settings.medium_user_id,
      title: post.title || "Untitled",
      contentHtml: post.content_html,
      tags: post.tags,
      canonicalUrl: canonicalBlogUrl(siteUrl(), post.slug),
    });
    await recordPublication(supabase, {
      postId,
      platform: "medium",
      status: "sent",
      externalUrl: result.url,
      externalId: result.id,
    });
    return NextResponse.json({ url: result.url });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await recordPublication(supabase, {
      postId,
      platform: "medium",
      status: "failed",
      error: message,
    });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
