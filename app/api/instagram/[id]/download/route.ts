import { type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { prepareInstagramPost, bundleInstagramZip } from "@/lib/platforms/instagram";
import { siteUrl } from "@/lib/publish-helpers";
import { canonicalBlogUrl } from "@/lib/platforms/blog";
import { slugify } from "@/lib/utils";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const [{ data: post }, { data: settings }] = await Promise.all([
    supabase.from("posts").select("*").eq("id", id).eq("author_id", user.id).single(),
    supabase.from("settings").select("*").eq("user_id", user.id).single(),
  ]);
  if (!post) return new Response("Not found", { status: 404 });

  const prepared = prepareInstagramPost({
    title: post.title || "Untitled",
    subtitle: post.subtitle,
    authorName: settings?.blog_author_name ?? undefined,
    contentHtml: post.content_html,
    excerpt: post.excerpt,
    tags: post.tags,
    canonicalUrl: canonicalBlogUrl(siteUrl(), post.slug),
  });

  const origin = new URL(request.url).origin;
  const cookieHeader = request.headers.get("cookie") ?? "";

  const slideImages = await Promise.all(
    prepared.slides.map(async (slide) => {
      const res = await fetch(`${origin}/api/og/instagram/${id}/${slide.index}`, {
        headers: { cookie: cookieHeader },
      });
      if (!res.ok) {
        throw new Error(`Slide ${slide.index} render failed: ${res.status}`);
      }
      return { index: slide.index, png: new Uint8Array(await res.arrayBuffer()) };
    })
  );

  const zip = await bundleInstagramZip(slideImages, prepared.caption);

  return new Response(new Uint8Array(zip), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${slugify(post.title || "post")}-instagram.zip"`,
    },
  });
}
