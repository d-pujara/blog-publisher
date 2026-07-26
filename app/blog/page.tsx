import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatDate, stripHtml } from "@/lib/utils";
import type { Post, Settings } from "@/lib/supabase/types";

export const revalidate = 60;

export const metadata = {
  title: "Abovewritten",
  description: "Essays and writing.",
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

  const featured = list[0];
  const rest = list.slice(1);

  // Group remaining posts by year (newest first)
  const byYear = new Map<number, Post[]>();
  for (const post of rest) {
    const year = post.published_at
      ? new Date(post.published_at).getFullYear()
      : new Date(post.created_at).getFullYear();
    if (!byYear.has(year)) byYear.set(year, []);
    byYear.get(year)!.push(post);
  }
  const years = Array.from(byYear.keys()).sort((a, b) => b - a);

  return (
    <main className="mx-auto max-w-3xl px-6 py-20">
      {/* Masthead */}
      <header className="mb-20 text-center">
        <h1 className="font-serif text-6xl tracking-tight text-[var(--color-fg)]">
          Abovewritten
        </h1>
        {author?.blog_author_bio && (
          <p className="mx-auto mt-6 max-w-2xl text-lg italic text-[var(--color-muted)]">
            {author.blog_author_bio}
          </p>
        )}
      </header>

      {list.length === 0 ? (
        <p className="text-center text-[var(--color-muted)]">
          No essays published yet.
        </p>
      ) : (
        <>
          {/* Featured post */}
          {featured && (
            <section className="mb-20">
              <Link
                href={`/blog/${featured.slug}`}
                className="group grid gap-8 sm:grid-cols-[1fr_1.2fr] sm:gap-10"
              >
                {featured.cover_image_url ? (
                  <div className="overflow-hidden rounded-[var(--radius)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={featured.cover_image_url}
                      alt=""
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>
                ) : (
                  <div className="hidden sm:block" />
                )}
                <div className="flex flex-col justify-center">
                  <p className="mb-3 text-xs uppercase tracking-widest text-[var(--color-accent)]">
                    Featured essay
                  </p>
                  <h2 className="font-serif text-4xl leading-tight tracking-tight text-[var(--color-fg)] group-hover:underline">
                    {featured.title}
                  </h2>
                  {featured.subtitle && (
                    <p className="mt-3 italic text-lg text-[var(--color-muted)]">
                      {featured.subtitle}
                    </p>
                  )}
                  <p className="mt-4 line-clamp-3 text-[var(--color-fg)]/80">
                    {featured.excerpt ??
                      stripHtml(featured.content_html).slice(0, 220) + "…"}
                  </p>
                  <p className="mt-5 text-sm font-medium text-[var(--color-accent)]">
                    Read essay →
                  </p>
                </div>
              </Link>
            </section>
          )}

          {/* Archive */}
          {rest.length > 0 && (
            <section className="mb-20">
              <h2 className="mb-8 font-serif text-2xl tracking-tight text-[var(--color-fg)]">
                All essays
              </h2>
              <div className="space-y-10">
                {years.map((year) => (
                  <div key={year}>
                    <h3 className="mb-3 text-sm font-medium uppercase tracking-widest text-[var(--color-muted)]">
                      {year}
                    </h3>
                    <ul className="divide-y divide-[var(--color-border)]">
                      {byYear.get(year)!.map((post) => (
                        <li
                          key={post.id}
                          className="flex items-baseline justify-between gap-4 py-3"
                        >
                          <Link
                            href={`/blog/${post.slug}`}
                            className="font-serif text-xl text-[var(--color-fg)] hover:underline"
                          >
                            {post.title}
                          </Link>
                          <span className="shrink-0 text-sm text-[var(--color-muted)]">
                            {post.published_at && formatDate(post.published_at)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {/* Footer */}
      <footer className="border-t border-[var(--color-border)] pt-8 text-center text-sm text-[var(--color-muted)]">
        <Link
          href="/blog/feed.xml"
          className="text-[var(--color-accent)] hover:underline"
        >
          Subscribe via RSS →
        </Link>
        <p className="mt-3 text-xs">
          © {new Date().getFullYear()}
          {author?.blog_author_name ? ` ${author.blog_author_name}` : ""}. All
          rights reserved.
        </p>
      </footer>
    </main>
  );
}
