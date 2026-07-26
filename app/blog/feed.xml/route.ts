import { createClient } from "@/lib/supabase/server";
import { stripHtml } from "@/lib/utils";
import { siteUrl } from "@/lib/publish-helpers";
import type { Post, Settings } from "@/lib/supabase/types";

export const revalidate = 3600; // 1 hour

function escapeXml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function toRFC822(input: string | Date): string {
  const d = typeof input === "string" ? new Date(input) : input;
  return d.toUTCString();
}

export async function GET() {
  const supabase = await createClient();
  const { data: posts } = await supabase
    .from("posts")
    .select("*")
    .eq("status", "published")
    .order("published_at", { ascending: false });

  const list = (posts ?? []) as Post[];

  let author: Settings | null = null;
  if (list.length > 0) {
    const { data } = await supabase
      .from("settings")
      .select("blog_author_name, blog_author_bio")
      .eq("user_id", list[0].author_id)
      .maybeSingle();
    author = (data as Settings | null) ?? null;
  }

  const base = siteUrl();
  const channelTitle = author?.blog_author_name ?? "Abovewritten";
  const channelDescription =
    author?.blog_author_bio ?? "Essays and writing.";
  const channelLink = `${base}/blog`;
  const lastBuildDate = toRFC822(new Date());

  const items = list
    .map((post) => {
      const url = `${base}/blog/${post.slug}`;
      const rawDescription =
        post.excerpt ?? stripHtml(post.content_html).slice(0, 300);
      const pubDate = toRFC822(post.published_at ?? post.created_at);
      return [
        "    <item>",
        `      <title>${escapeXml(post.title)}</title>`,
        `      <link>${escapeXml(url)}</link>`,
        `      <guid isPermaLink="true">${escapeXml(url)}</guid>`,
        `      <pubDate>${pubDate}</pubDate>`,
        `      <description>${escapeXml(rawDescription)}</description>`,
        "    </item>",
      ].join("\n");
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(channelTitle)}</title>
    <link>${escapeXml(channelLink)}</link>
    <description>${escapeXml(channelDescription)}</description>
    <language>en-us</language>
    <lastBuildDate>${lastBuildDate}</lastBuildDate>
    <atom:link href="${escapeXml(`${base}/blog/feed.xml`)}" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
