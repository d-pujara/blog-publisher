import type { SupabaseClient } from "@supabase/supabase-js";
import type { Platform, PublicationStatus } from "@/lib/supabase/types";

export async function recordPublication(
  supabase: SupabaseClient,
  args: {
    postId: string;
    platform: Platform;
    status: PublicationStatus;
    externalUrl?: string | null;
    externalId?: string | null;
    payload?: Record<string, unknown> | null;
    error?: string | null;
  }
) {
  return supabase
    .from("publications")
    .upsert(
      {
        post_id: args.postId,
        platform: args.platform,
        status: args.status,
        external_url: args.externalUrl ?? null,
        external_id: args.externalId ?? null,
        payload: args.payload ?? null,
        error: args.error ?? null,
        sent_at: new Date().toISOString(),
      },
      { onConflict: "post_id,platform" }
    )
    .select("*")
    .single();
}

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
}
