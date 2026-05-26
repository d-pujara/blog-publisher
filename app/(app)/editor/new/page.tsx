import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { slugify } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function NewPostPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const baseSlug = slugify(`draft-${Date.now()}`);
  const { data, error } = await supabase
    .from("posts")
    .insert({
      author_id: user.id,
      title: "",
      slug: baseSlug,
      content_html: "",
      status: "draft",
    })
    .select("id")
    .single();

  if (error || !data) {
    return (
      <div className="p-8">
        <p className="text-sm text-[var(--color-danger)]">Failed to create draft: {error?.message}</p>
      </div>
    );
  }

  redirect(`/editor/${data.id}`);
}
