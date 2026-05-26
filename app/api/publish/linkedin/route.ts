import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { buildLinkedInDraft } from "@/lib/platforms/linkedin";
import { recordPublication, siteUrl } from "@/lib/publish-helpers";
import { canonicalBlogUrl } from "@/lib/platforms/blog";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { postId } = (await request.json()) as { postId: string };

  const { data: post } = await supabase
    .from("posts")
    .select("*")
    .eq("id", postId)
    .eq("author_id", user.id)
    .single();
  if (!post) return NextResponse.json({ error: "Post not found" }, { status: 404 });

  const draft = buildLinkedInDraft({
    title: post.title || "Untitled",
    contentHtml: post.content_html,
    tags: post.tags,
    canonicalUrl: canonicalBlogUrl(siteUrl(), post.slug),
  });

  await recordPublication(supabase, {
    postId,
    platform: "linkedin",
    status: "manual",
    payload: { text: draft.text },
  });

  return NextResponse.json({
    text: draft.text,
    composerUrl: draft.composerUrl,
    shareUrl: draft.shareUrl,
  });
}
