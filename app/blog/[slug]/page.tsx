import { notFound } from "next/navigation";
import Link from "next/link";
import DOMPurify from "isomorphic-dompurify";
import { createClient } from "@/lib/supabase/server";
import { formatDate, readingTime, stripHtml } from "@/lib/utils";
import { siteUrl } from "@/lib/publish-helpers";
import type { Post, Settings } from "@/lib/supabase/types";

export const revalidate = 60;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: post } = await supabase
    .from("posts")
    .select("title, subtitle, excerpt, cover_image_url, content_html")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (!post) return { title: "Not found" };

  const description =
    post.excerpt ??
    post.subtitle ??
    (post.content_html ? stripHtml(post.content_html).slice(0, 200) : undefined);

  return {
    title: post.title,
    description,
    openGraph: {
      title: post.title,
      description,
      type: "article",
      url: `${siteUrl()}/blog/${slug}`,
      images: post.cover_image_url
        ? [{ url: post.cover_image_url }]
        : undefined,
    },
    twitter: {
      card: post.cover_image_url ? "summary_large_image" : "summary",
      title: post.title,
      description,
      images: post.cover_image_url ? [post.cover_image_url] : undefined,
    },
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: post } = await supabase
    .from("posts")
    .select("*")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();

  if (!post) notFound();
  const typedPost = post as Post;

  const { data: author } = await supabase
    .from("settings")
    .select("blog_author_name, blog_author_bio")
    .eq("user_id", typedPost.author_id)
    .maybeSingle();
  const typedAuthor = author as Settings | null;

  const sanitized = DOMPurify.sanitize(typedPost.content_html, {
    ALLOWED_TAGS: [
      "p", "br", "strong", "em", "u", "s", "del",
      "h1", "h2", "h3", "h4", "h5", "h6",
      "ul", "ol", "li", "blockquote", "code", "pre",
      "a", "img", "hr",
      "figure", "figcaption",
    ],
    ALLOWED_ATTR: ["href", "title", "alt", "src", "width", "height", "target", "rel"],
  });

  // Apply drop-cap class to the first <p> tag.
  const safeHtml = sanitized.replace(/<p>/, '<p class="with-drop-cap">');

  const minutes = readingTime(stripHtml(typedPost.content_html));

  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <nav className="mb-12 text-sm">
        <Link
          href="/blog"
          className="text-[var(--color-muted)] transition-colors hover:text-[var(--color-fg)]"
        >
          ← All essays
        </Link>
      </nav>

      <article>
        <header className="mb-10 text-center">
          <h1 className="font-serif text-5xl leading-tight tracking-tight text-[var(--color-fg)]">
            {typedPost.title}
          </h1>
          {typedPost.subtitle && (
            <p className="mt-4 font-serif text-xl italic text-[var(--color-muted)]">
              {typedPost.subtitle}
            </p>
          )}
          <p className="mt-6 text-sm text-[var(--color-muted)]">
            {typedPost.published_at && formatDate(typedPost.published_at)}
            {" · "}
            {minutes} min read
            {typedAuthor?.blog_author_name && (
              <> · By {typedAuthor.blog_author_name}</>
            )}
          </p>
        </header>

        {typedPost.cover_image_url && (
          <figure className="my-8">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={typedPost.cover_image_url}
              alt=""
              className="w-full rounded-lg"
            />
          </figure>
        )}

        <div
          className="editorial-prose"
          dangerouslySetInnerHTML={{ __html: safeHtml }}
        />

        {/* Author bio footer */}
        <footer className="mx-auto mt-20 max-w-2xl border-t border-[var(--color-border)] pt-10">
          {typedAuthor?.blog_author_name && (
            <div className="flex items-start gap-4">
              <div
                aria-hidden
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[var(--color-muted-bg)] font-serif text-xl text-[var(--color-muted)]"
              >
                {typedAuthor.blog_author_name.charAt(0).toUpperCase()}
              </div>
              <div>
                <p className="font-serif text-lg text-[var(--color-fg)]">
                  {typedAuthor.blog_author_name}
                </p>
                {typedAuthor.blog_author_bio && (
                  <p className="mt-1 text-sm text-[var(--color-muted)]">
                    {typedAuthor.blog_author_bio}
                  </p>
                )}
              </div>
            </div>
          )}
          <div className="mt-8 text-center text-sm">
            <Link
              href="/blog/feed.xml"
              className="text-[var(--color-accent)] hover:underline"
            >
              Subscribe via RSS →
            </Link>
          </div>
        </footer>
      </article>
    </main>
  );
}
