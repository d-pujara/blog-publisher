// Splits a post into Instagram carousel slides. Each slide has a short
// chunk of text suitable for a 1080x1350 image rendered by Satori.

import { stripHtml } from "@/lib/utils";

export interface Slide {
  index: number;
  kind: "cover" | "body" | "outro";
  heading?: string;
  body?: string;
}

interface SplitOptions {
  title: string;
  subtitle?: string | null;
  authorName?: string;
  ctaText?: string;
  maxBodyChars?: number; // per slide
  maxSlides?: number;
}

export function htmlToInstagramSlides(html: string, opts: SplitOptions): Slide[] {
  const maxBodyChars = opts.maxBodyChars ?? 260;
  const maxSlides = opts.maxSlides ?? 10;

  // Pull paragraph-like chunks out of the HTML
  const blocks = html
    .replace(/<h([1-6])[^>]*>/gi, "\n\n## ")
    .replace(/<\/h[1-6]>/gi, "\n\n")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ")
    .replace(/<\/li>/gi, "\n");

  const text = stripHtml(blocks).replace(/\n{3,}/g, "\n\n").trim();
  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  // Pack paragraphs into slides under maxBodyChars
  const bodySlides: Slide[] = [];
  let buf = "";
  for (const p of paragraphs) {
    if ((buf + "\n\n" + p).trim().length > maxBodyChars && buf) {
      bodySlides.push({ index: 0, kind: "body", body: buf.trim() });
      buf = p;
    } else {
      buf = buf ? `${buf}\n\n${p}` : p;
    }
    if (bodySlides.length >= maxSlides - 2) break;
  }
  if (buf) bodySlides.push({ index: 0, kind: "body", body: buf.trim() });

  const cover: Slide = {
    index: 0,
    kind: "cover",
    heading: opts.title,
    body: opts.subtitle ?? undefined,
  };
  const outro: Slide = {
    index: 0,
    kind: "outro",
    heading: opts.ctaText ?? "Read the full essay",
    body: opts.authorName ? `— ${opts.authorName}` : undefined,
  };

  const slides = [cover, ...bodySlides.slice(0, maxSlides - 2), outro];
  return slides.map((s, i) => ({ ...s, index: i }));
}

export function instagramCaption(opts: {
  title: string;
  excerpt?: string | null;
  url?: string;
  hashtags?: string[];
}): string {
  const parts = [opts.title];
  if (opts.excerpt) parts.push("", opts.excerpt);
  if (opts.url) parts.push("", `Full essay: ${opts.url}`);
  if (opts.hashtags?.length) {
    parts.push(
      "",
      opts.hashtags.map((t) => `#${t.replace(/[^a-zA-Z0-9]/g, "")}`).join(" ")
    );
  }
  return parts.join("\n");
}
