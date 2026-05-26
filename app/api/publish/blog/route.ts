import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { recordPublication, siteUrl } from "@/lib/publish-helpers";
import { canonicalBlogUrl } from "@/lib/platforms/blog";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { postId } = (await request.json()) as { postId: string };
  if (!postId) return NextResponse.json({ error: "Missing postId" }, { status: 400 });

  const { data: post } = await supabase
    .from("posts")
    .select("*")
    .eq("id", postId)
    .eq("author_id", user.id)
    .single();
  if (!post) return NextResponse.json({ error: "Post not found" }, { status: 404 });

  const { error: updErr } = await supabase
    .from("posts")
    .update({
      status: "published",
      published_at: post.published_at ?? new Date().toISOString(),
    })
    .eq("id", postId);
  if (updErr) return NextResponse.json({ error: updErr.message }, { status: 500 });

  const url = canonicalBlogUrl(siteUrl(), post.slug);
  await recordPublication(supabase, {
    postId,
    platform: "blog",
    status: "published",
    externalUrl: url,
  });

  return NextResponse.json({ url });
}
