import { notFound } from "next/navigation";
import Link from "next/link";
import DOMPurify from "isomorphic-dompurify";
import { createClient } from "@/lib/supabase/server";
import { formatDate, readingTime, stripHtml } from "@/lib/utils";
import type { Post, Settings } from "@/lib/supabase/types";

export const revalidate = 60;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: post } = await supabase
    .from("posts")
    .select("title, subtitle, excerpt, cover_image_url")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  if (!post) return { title: "Not found" };
  return {
    title: post.title,
    description: post.excerpt ?? post.subtitle ?? undefined,
    openGraph: {
      title: post.title,
      description: post.excerpt ?? post.subtitle ?? undefined,
      images: post.cover_image_url ? [{ url: post.cover_image_url }] : undefined,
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

  const safeHtml = DOMPurify.sanitize(typedPost.content_html, {
    ALLOWED_TAGS: [
      "p", "br", "strong", "em", "u", "s", "del",
      "h1", "h2", "h3", "h4", "h5", "h6",
      "ul", "ol", "li", "blockquote", "code", "pre",
      "a", "img", "hr",
      "figure", "figcaption",
    ],
    ALLOWED_ATTR: ["href", "title", "alt", "src", "width", "height", "target", "rel"],
  });

  return (
    <main className="mx-auto max-w-2xl px-6 py-12">
      <nav className="mb-8 text-sm">
        <Link href="/blog" className="text-[var(--color-muted)] hover:text-[var(--color-fg)]">
          ← All posts
        </Link>
      </nav>

      <article>
        <header className="mb-8">
          <h1 className="text-4xl font-bold tracking-tight leading-tight">{typedPost.title}</h1>
          {typedPost.subtitle && (
            <p className="mt-3 text-xl text-[var(--color-muted)]">{typedPost.subtitle}</p>
          )}
          <p className="mt-4 text-sm text-[var(--color-muted)]">
            {typedAuthor?.blog_author_name && <>By {typedAuthor.blog_author_name} · </>}
            {typedPost.published_at && formatDate(typedPost.published_at)} ·{" "}
            {readingTime(stripHtml(typedPost.content_html))} min read
          </p>
          {typedPost.cover_image_url && (
            <div className="mt-6">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={typedPost.cover_image_url}
                alt=""
                className="w-full rounded-[var(--radius)]"
              />
            </div>
          )}
        </header>

        <div className="article-prose" dangerouslySetInnerHTML={{ __html: safeHtml }} />

        {typedAuthor?.blog_author_bio && (
          <footer className="mt-16 border-t border-[var(--color-border)] pt-8">
            <p className="text-sm text-[var(--color-muted)]">
              <strong className="text-[var(--color-fg)]">{typedAuthor.blog_author_name}</strong>{" "}
              — {typedAuthor.blog_author_bio}
            </p>
          </footer>
        )}
      </article>
    </main>
  );
}
