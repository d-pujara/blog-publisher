import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function PUT(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = (await request.json()) as Record<string, unknown>;
  // Whitelist editable fields
  const FIELDS = [
    "medium_token",
    "medium_user_id",
    "substack_post_email",
    "resend_from_email",
    "linkedin_handle",
    "instagram_access_token",
    "instagram_user_id",
    "blog_author_name",
    "blog_author_bio",
  ] as const;

  const row: Record<string, unknown> = { user_id: user.id };
  for (const f of FIELDS) {
    if (f in body) row[f] = body[f] === "" ? null : body[f];
  }

  const { data, error } = await supabase
    .from("settings")
    .upsert(row, { onConflict: "user_id" })
    .select("*")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ settings: data });
}
