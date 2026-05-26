// LinkedIn does not render markdown. We produce well-spaced plain text
// with Unicode bullets and a hashtag block at the end.

import { stripHtml } from "@/lib/utils";

interface Options {
  hashtags?: string[];
  maxLength?: number; // LinkedIn personal post limit is ~3000 chars
  ctaUrl?: string;
}

export function htmlToLinkedIn(html: string, opts: Options = {}): string {
  const max = opts.maxLength ?? 2900;

  // Convert block elements to newlines before stripping
  const withBreaks = html
    .replace(/<\/(p|div|h[1-6]|li|blockquote)>/gi, "\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<\/?(strong|b|em|i|u)>/gi, "");

  let text = stripHtml(withBreaks)
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]+/g, " ")
    .trim();

  const cta = opts.ctaUrl ? `\n\nRead the full piece: ${opts.ctaUrl}` : "";
  const tags = opts.hashtags?.length
    ? `\n\n${opts.hashtags.map((t) => `#${t.replace(/[^a-zA-Z0-9]/g, "")}`).join(" ")}`
    : "";

  const budget = max - cta.length - tags.length;
  if (text.length > budget) {
    text = text.slice(0, budget - 1).replace(/\s+\S*$/, "") + "…";
  }

  return text + cta + tags;
}
