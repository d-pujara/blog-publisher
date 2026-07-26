import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { generateVoiceProfile } from "@/lib/ai/voice";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(_request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Pull most recent posts the author has written.
  // Prefer published, but fall back to drafts if none are published yet.
  let { data: posts } = await supabase
    .from("posts")
    .select("title, content_html")
    .eq("author_id", user.id)
    .eq("status", "published")
    .order("updated_at", { ascending: false })
    .limit(10);

  if (!posts || posts.length === 0) {
    const fallback = await supabase
      .from("posts")
      .select("title, content_html")
      .eq("author_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(10);
    posts = fallback.data;
  }

  if (!posts || posts.length === 0) {
    return NextResponse.json(
      { error: "Write at least one post first — voice fingerprinting needs samples to analyze." },
      { status: 400 }
    );
  }

  const samples = posts.filter((p) => (p.content_html ?? "").length > 200);
  if (samples.length === 0) {
    return NextResponse.json(
      { error: "Your posts are too short to fingerprint. Write at least one with 200+ characters of content." },
      { status: 400 }
    );
  }

  try {
    const profile = await generateVoiceProfile(samples);
    const { data: updated, error } = await supabase
      .from("settings")
      .upsert(
        {
          user_id: user.id,
          voice_profile: profile,
          voice_updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      )
      .select("voice_profile, voice_updated_at")
      .single();

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({
      profile: updated.voice_profile,
      updated_at: updated.voice_updated_at,
      samples_analyzed: samples.length,
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : String(e) },
      { status: 500 }
    );
  }
}
