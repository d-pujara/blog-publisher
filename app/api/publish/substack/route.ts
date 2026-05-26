import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { publishToSubstack } from "@/lib/platforms/substack";
import { recordPublication } from "@/lib/publish-helpers";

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
  if (!settings?.substack_post_email || !settings?.resend_from_email) {
    return NextResponse.json(
      { error: "Substack not configured. Set post-by-email and Resend sender in Settings." },
      { status: 400 }
    );
  }
  if (!process.env.RESEND_API_KEY) {
    return NextResponse.json({ error: "RESEND_API_KEY env var is missing." }, { status: 500 });
  }

  try {
    const result = await publishToSubstack(
      {
        toEmail: settings.substack_post_email,
        fromEmail: settings.resend_from_email,
        title: post.title || "Untitled",
        subtitle: post.subtitle,
        contentHtml: post.content_html,
        coverImageUrl: post.cover_image_url,
      },
      process.env.RESEND_API_KEY
    );
    await recordPublication(supabase, {
      postId,
      platform: "substack",
      status: "sent",
      externalId: result.messageId,
      payload: { recipient: settings.substack_post_email },
    });
    return NextResponse.json({
      ok: true,
      message: "Sent to Substack as a draft email. Open Substack to publish.",
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await recordPublication(supabase, {
      postId,
      platform: "substack",
      status: "failed",
      error: message,
    });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
