import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const BodySchema = z.object({
  url: z.string().url(),
});

// Small set of meta tags we want to extract from the head.
// Keys are the canonical names we return; values are the names/properties
// we'll match against (in priority order) in the parsed meta tags.
const META_PRIORITY: Record<string, string[]> = {
  title: ["og:title", "twitter:title"],
  description: ["og:description", "twitter:description", "description"],
  image: ["og:image", "og:image:url", "og:image:secure_url", "twitter:image", "twitter:image:src"],
  siteName: ["og:site_name", "application-name"],
  type: ["og:type"],
};

interface OgMeta {
  title?: string;
  description?: string;
  image?: string;
  siteName?: string;
  favicon?: string;
  type?: string;
}

function decodeHtmlEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(parseInt(d, 10)))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16)));
}

function getAttr(tag: string, attr: string): string | undefined {
  // Match attr="value", attr='value', or attr=value (unquoted).
  const re = new RegExp(
    `\\b${attr}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`,
    "i"
  );
  const m = tag.match(re);
  if (!m) return undefined;
  const raw = m[1] ?? m[2] ?? m[3] ?? "";
  return decodeHtmlEntities(raw).trim();
}

function parseMetaTags(html: string): Record<string, string> {
  const tags: Record<string, string> = {};
  // Find every <meta ...> tag in the document (case-insensitive, multi-line).
  const re = /<meta\b[^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    const tag = m[0];
    const name = getAttr(tag, "property") ?? getAttr(tag, "name") ?? getAttr(tag, "itemprop");
    const content = getAttr(tag, "content");
    if (name && content && !(name.toLowerCase() in tags)) {
      tags[name.toLowerCase()] = content;
    }
  }
  return tags;
}

function pickMeta(metas: Record<string, string>, keys: string[]): string | undefined {
  for (const k of keys) {
    const v = metas[k.toLowerCase()];
    if (v) return v;
  }
  return undefined;
}

function extractTitleTag(html: string): string | undefined {
  const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!m) return undefined;
  return decodeHtmlEntities(m[1].replace(/\s+/g, " ").trim());
}

function extractFavicon(html: string, baseUrl: URL): string | undefined {
  // Look for <link rel="icon"> / "shortcut icon" / "apple-touch-icon".
  const re = /<link\b[^>]*>/gi;
  let m: RegExpExecArray | null;
  const candidates: { rel: string; href: string }[] = [];
  while ((m = re.exec(html)) !== null) {
    const tag = m[0];
    const rel = getAttr(tag, "rel")?.toLowerCase();
    const href = getAttr(tag, "href");
    if (!rel || !href) continue;
    if (
      rel.includes("icon") ||
      rel === "shortcut icon" ||
      rel === "apple-touch-icon"
    ) {
      candidates.push({ rel, href });
    }
  }
  if (candidates.length === 0) return undefined;
  // Prefer apple-touch-icon, then any icon.
  const sorted = candidates.sort((a, b) => {
    const score = (r: string) =>
      r.includes("apple-touch-icon") ? 2 : r.includes("icon") ? 1 : 0;
    return score(b.rel) - score(a.rel);
  });
  try {
    return new URL(sorted[0].href, baseUrl).toString();
  } catch {
    return undefined;
  }
}

function absolutize(value: string | undefined, baseUrl: URL): string | undefined {
  if (!value) return undefined;
  try {
    return new URL(value, baseUrl).toString();
  } catch {
    return value;
  }
}

async function fetchHtml(url: string): Promise<string> {
  // 5s aggressive timeout. AbortSignal.timeout is available on Node 20+.
  const signal = AbortSignal.timeout(5000);
  const res = await fetch(url, {
    signal,
    redirect: "follow",
    headers: {
      // Some sites gate OG tags behind a user agent.
      "User-Agent":
        "Mozilla/5.0 (compatible; AbovewrittenBot/1.0; +https://abovewritten.app)",
      Accept: "text/html,application/xhtml+xml",
    },
  });
  if (!res.ok) {
    throw new Error(`Fetch failed: ${res.status}`);
  }
  const contentType = res.headers.get("content-type") ?? "";
  if (!contentType.includes("html")) {
    throw new Error(`Not an HTML page (${contentType || "unknown"})`);
  }
  // Cap the body size we'll parse — head usually fits in <64 KB.
  const reader = res.body?.getReader();
  if (!reader) return await res.text();

  const decoder = new TextDecoder();
  let total = 0;
  let html = "";
  const LIMIT = 256 * 1024; // 256 KB
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    total += value.byteLength;
    html += decoder.decode(value, { stream: true });
    if (total >= LIMIT || /<\/head>/i.test(html)) {
      try {
        await reader.cancel();
      } catch {
        // ignore
      }
      break;
    }
  }
  html += decoder.decode();
  return html;
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid url" }, { status: 400 });
  }

  let target: URL;
  try {
    target = new URL(parsed.data.url);
  } catch {
    return NextResponse.json({ error: "Invalid url" }, { status: 400 });
  }

  if (target.protocol !== "http:" && target.protocol !== "https:") {
    return NextResponse.json({ error: "Unsupported protocol" }, { status: 400 });
  }

  try {
    const html = await fetchHtml(target.toString());
    const metas = parseMetaTags(html);

    const result: OgMeta & { url: string } = {
      url: target.toString(),
      title:
        pickMeta(metas, META_PRIORITY.title) ?? extractTitleTag(html) ?? undefined,
      description: pickMeta(metas, META_PRIORITY.description),
      image: absolutize(pickMeta(metas, META_PRIORITY.image), target),
      siteName: pickMeta(metas, META_PRIORITY.siteName) ?? target.hostname,
      type: pickMeta(metas, META_PRIORITY.type),
      favicon:
        extractFavicon(html, target) ??
        `${target.origin}/favicon.ico`,
    };

    return NextResponse.json(result);
  } catch (e) {
    const message =
      (e as Error).name === "TimeoutError" || (e as Error).name === "AbortError"
        ? "Request timed out"
        : (e as Error).message || "Failed to fetch URL";
    return NextResponse.json(
      { url: target.toString(), error: message },
      { status: 200 }
    );
  }
}
