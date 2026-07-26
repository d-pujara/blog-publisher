import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/";

  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=missing_code`);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.user) {
    return NextResponse.redirect(`${origin}/login?error=auth_failed`);
  }

  // Allow-list check: restrict signup to a single configured email (case-insensitive)
  const allowed = process.env.ALLOWED_EMAIL?.trim().toLowerCase();
  const userEmail = data.user.email?.trim().toLowerCase();
  if (allowed && userEmail !== allowed) {
    await supabase.auth.signOut();
    return NextResponse.redirect(
      `${origin}/login?error=not_authorized&got=${encodeURIComponent(userEmail ?? "unknown")}`
    );
  }

  return NextResponse.redirect(`${origin}${next}`);
}
