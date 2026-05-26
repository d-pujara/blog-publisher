import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { fetchMediumUserId } from "@/lib/platforms/medium";

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { token } = (await request.json()) as { token: string };
  if (!token) return NextResponse.json({ error: "Missing token" }, { status: 400 });

  try {
    const userId = await fetchMediumUserId(token);
    return NextResponse.json({ userId });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : String(e) },
      { status: 500 }
    );
  }
}
