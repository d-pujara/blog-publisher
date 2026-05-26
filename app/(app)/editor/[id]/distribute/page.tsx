import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { DistributeClient } from "./distribute-client";

export const dynamic = "force-dynamic";

export default async function DistributePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: post }, { data: publications }, { data: settings }] = await Promise.all([
    supabase.from("posts").select("*").eq("id", id).single(),
    supabase.from("publications").select("*").eq("post_id", id),
    supabase.from("settings").select("*").eq("user_id", user.id).single(),
  ]);

  if (!post) notFound();

  return (
    <DistributeClient
      post={post}
      initialPublications={publications ?? []}
      settings={settings ?? null}
    />
  );
}
