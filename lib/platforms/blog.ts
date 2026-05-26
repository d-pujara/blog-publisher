// Personal blog adapter — the personal blog *is* this app's /blog route,
// so "publishing" means flipping the post status to 'published' and
// recording the canonical URL.

export function canonicalBlogUrl(siteUrl: string, slug: string): string {
  const base = siteUrl.replace(/\/$/, "");
  return `${base}/blog/${slug}`;
}
