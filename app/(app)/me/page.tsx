import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Post, Settings } from "@/lib/supabase/types";
import { MeClient } from "./me-client";

export const dynamic = "force-dynamic";

export default async function MePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Use maybeSingle so we never throw PGRST116 when the row hasn't been
  // created yet (new accounts). If anything else goes wrong, fall through
  // with null settings — the client renders an empty-state.
  const settingsRes = await supabase
    .from("settings")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  const settings: Settings | null =
    settingsRes.error || !settingsRes.data
      ? null
      : (settingsRes.data as Settings);

  const postsRes = await supabase
    .from("posts")
    .select("*")
    .eq("author_id", user.id)
    .order("updated_at", { ascending: false })
    .limit(10);

  const posts: Post[] = (postsRes.data ?? []) as Post[];

  return <MeClient initialSettings={settings} initialPosts={posts} />;
}
