import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Reference corpus = the set of the author's posts the AI is allowed to draw
// from when fingerprinting voice or generating new content. By default every
// post is included; the user can toggle posts out via this endpoint.
//
// Required migration (run once when ready):
//   ALTER TABLE public.posts
//     ADD COLUMN IF NOT EXISTS voice_excluded boolean NOT NULL DEFAULT false;
//
// Until that migration ships, this route degrades gracefully:
//  - GET returns every post with `included: true`
//  - PATCH returns `{ ok: true, pending_migration: true }` without mutating

interface PostRow {
  id: string;
  title: string | null;
  updated_at: string;
  voice_excluded?: boolean | null;
}

function isMissingColumn(message: string | null | undefined): boolean {
  if (!message) return false;
  const m = message.toLowerCase();
  // Postgres "column ... does not exist" surfaces in different shapes depending
  // on PostgREST vs supabase-js. Match the common variants.
  return (
    m.includes("voice_excluded") &&
    (m.includes("does not exist") || m.includes("could not find") || m.includes("unknown column"))
  );
}

export async function GET(_request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Try the column-aware query first.
  let posts: PostRow[] = [];
  const withCol = await supabase
    .from("posts")
    .select("id, title, updated_at, voice_excluded")
    .eq("author_id", user.id)
    .order("updated_at", { ascending: false })
    .limit(10);

  if (withCol.error && isMissingColumn(withCol.error.message)) {
    const fallback = await supabase
      .from("posts")
      .select("id, title, updated_at")
      .eq("author_id", user.id)
      .order("updated_at", { ascending: false })
      .limit(10);
    if (fallback.error) {
      return NextResponse.json({ error: fallback.error.message }, { status: 500 });
    }
    posts = (fallback.data ?? []) as PostRow[];
  } else if (withCol.error) {
    return NextResponse.json({ error: withCol.error.message }, { status: 500 });
  } else {
    posts = (withCol.data ?? []) as PostRow[];
  }

  const result = posts.map((p) => ({
    id: p.id,
    title: p.title ?? "Untitled",
    updated_at: p.updated_at,
    included: !(p.voice_excluded ?? false),
  }));

  return NextResponse.json({ posts: result });
}

export async function PATCH(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: { post_id?: unknown; included?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const post_id = typeof body.post_id === "string" ? body.post_id : null;
  const included = typeof body.included === "boolean" ? body.included : null;
  if (!post_id || included === null) {
    return NextResponse.json(
      { error: "post_id (string) and included (boolean) are required" },
      { status: 400 }
    );
  }

  const { error } = await supabase
    .from("posts")
    .update({ voice_excluded: !included })
    .eq("id", post_id)
    .eq("author_id", user.id);

  if (error) {
    if (isMissingColumn(error.message)) {
      // Column hasn't been added yet — degrade gracefully so the UI keeps
      // working. The toggle just won't persist until the migration runs.
      return NextResponse.json({ ok: true, pending_migration: true });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
