import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatDate, readingTime, stripHtml } from "@/lib/utils";
import type { Post, Settings } from "@/lib/supabase/types";

export const revalidate = 60;

export const metadata = {
  title: "Blog",
};

export default async function BlogIndexPage() {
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

  return (
    <main className="mx-auto max-w-2xl px-6 py-16">
      <header className="mb-12 border-b border-[var(--color-border)] pb-8">
        <h1 className="text-3xl font-bold tracking-tight">
          {author?.blog_author_name ?? "Blog"}
        </h1>
        {author?.blog_author_bio && (
          <p className="mt-2 text-[var(--color-muted)]">{author.blog_author_bio}</p>
        )}
      </header>

      {list.length === 0 ? (
        <p className="text-[var(--color-muted)]">No posts published yet.</p>
      ) : (
        <ul className="flex flex-col gap-8">
          {list.map((post) => {
            const excerpt = post.excerpt ?? stripHtml(post.content_html).slice(0, 220);
            return (
              <li key={post.id} className="border-b border-[var(--color-border)] pb-8 last:border-0">
                <Link href={`/blog/${post.slug}`} className="group">
                  <h2 className="text-2xl font-semibold tracking-tight group-hover:underline">
                    {post.title}
                  </h2>
                  {post.subtitle && (
                    <p className="mt-1 text-[var(--color-muted)]">{post.subtitle}</p>
                  )}
                  <p className="mt-3 text-sm text-[var(--color-fg)]/80 line-clamp-3">{excerpt}…</p>
                  <p className="mt-3 text-xs text-[var(--color-muted)]">
                    {post.published_at && formatDate(post.published_at)} ·{" "}
                    {readingTime(stripHtml(post.content_html))} min read
                  </p>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
