// Dev-only auto-login. Creates a dev user (if missing) and signs them in via
// password so localhost iteration doesn't go through the magic-link flow.
// 403s in production. Requires SUPABASE_SERVICE_ROLE_KEY in .env.local.

import { NextResponse, type NextRequest } from "next/server";
import { createClient as createAdminClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

const DEV_PASSWORD = "dev-local-not-for-prod-9b3a";

export async function GET(request: NextRequest) {
  if (process.env.NODE_ENV === "production") {
    return new NextResponse("Forbidden", { status: 403 });
  }

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!serviceKey || !supabaseUrl) {
    return new NextResponse(
      "Set SUPABASE_SERVICE_ROLE_KEY in .env.local.\n" +
        "Grab it from: https://supabase.com/dashboard/project/_/settings/api",
      { status: 500 }
    );
  }

  const email = (process.env.ALLOWED_EMAIL ?? "dev@local.test").trim().toLowerCase();

  const admin = createAdminClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 1. Ensure user exists (idempotent — ignore "already registered" errors)
  await admin.auth.admin.createUser({
    email,
    password: DEV_PASSWORD,
    email_confirm: true,
  });

  // 2. Sign in via cookie-bound server client
  const supabase = await createClient();
  let { error } = await supabase.auth.signInWithPassword({ email, password: DEV_PASSWORD });

  // 3. If sign-in failed (e.g., user existed with different password), reset and retry
  if (error) {
    const { data: list } = await admin.auth.admin.listUsers();
    const existing = list.users.find((u) => u.email?.toLowerCase() === email);
    if (existing) {
      await admin.auth.admin.updateUserById(existing.id, {
        password: DEV_PASSWORD,
        email_confirm: true,
      });
      const retry = await supabase.auth.signInWithPassword({ email, password: DEV_PASSWORD });
      error = retry.error;
    }
  }

  if (error) {
    return new NextResponse("Dev sign-in failed: " + error.message, { status: 500 });
  }

  const nextPath = new URL(request.url).searchParams.get("next") ?? "/";
  return NextResponse.redirect(new URL(nextPath, request.url));
}
