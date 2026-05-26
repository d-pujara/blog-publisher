// Instagram adapter — renders carousel slides as PNGs and returns them as
// a downloadable zip + caption. Optionally publishes directly via the
// Facebook Graph API if instagram_access_token + instagram_user_id are set.

import JSZip from "jszip";
import {
  htmlToInstagramSlides,
  instagramCaption,
  type Slide,
} from "@/lib/formatters/html-to-instagram";

export interface InstagramPrepareInput {
  title: string;
  subtitle?: string | null;
  authorName?: string;
  contentHtml: string;
  excerpt?: string | null;
  tags: string[];
  canonicalUrl?: string;
}

export interface InstagramPrepareResult {
  slides: Slide[];
  caption: string;
}

export function prepareInstagramPost(input: InstagramPrepareInput): InstagramPrepareResult {
  const slides = htmlToInstagramSlides(input.contentHtml, {
    title: input.title,
    subtitle: input.subtitle,
    authorName: input.authorName,
  });
  const caption = instagramCaption({
    title: input.title,
    excerpt: input.excerpt,
    url: input.canonicalUrl,
    hashtags: input.tags,
  });
  return { slides, caption };
}

export async function bundleInstagramZip(
  slideImages: { index: number; png: ArrayBuffer | Uint8Array }[],
  caption: string
): Promise<Uint8Array> {
  const zip = new JSZip();
  for (const slide of slideImages) {
    const name = `slide-${String(slide.index + 1).padStart(2, "0")}.png`;
    zip.file(name, slide.png);
  }
  zip.file("caption.txt", caption);
  zip.file(
    "README.txt",
    [
      "Instagram carousel ready to post:",
      "1. Open Instagram on your phone.",
      "2. Tap + and select Post.",
      "3. Tap the carousel icon and select all slide PNGs in order.",
      "4. Paste caption.txt as the caption.",
    ].join("\n")
  );
  return await zip.generateAsync({ type: "uint8array" });
}

// Optional: direct publish via Facebook Graph API.
// Requires an IG Business account, FB app, and a long-lived token with
// instagram_basic + instagram_content_publish + pages_show_list scopes.
export interface InstagramGraphInput {
  accessToken: string;
  igUserId: string;
  imageUrls: string[]; // publicly reachable URLs
  caption: string;
}

export async function publishInstagramCarousel(input: InstagramGraphInput): Promise<{ id: string }> {
  if (input.imageUrls.length < 2) {
    throw new Error("Instagram carousel requires at least 2 images");
  }
  // Step 1: create child item containers
  const childIds: string[] = [];
  for (const url of input.imageUrls) {
    const res = await fetch(
      `https://graph.facebook.com/v20.0/${input.igUserId}/media?image_url=${encodeURIComponent(url)}&is_carousel_item=true&access_token=${input.accessToken}`,
      { method: "POST" }
    );
    if (!res.ok) throw new Error(`IG child create failed: ${await res.text()}`);
    const { id } = (await res.json()) as { id: string };
    childIds.push(id);
  }
  // Step 2: create the carousel container
  const containerRes = await fetch(
    `https://graph.facebook.com/v20.0/${input.igUserId}/media?media_type=CAROUSEL&children=${childIds.join(",")}&caption=${encodeURIComponent(input.caption)}&access_token=${input.accessToken}`,
    { method: "POST" }
  );
  if (!containerRes.ok) throw new Error(`IG container failed: ${await containerRes.text()}`);
  const { id: containerId } = (await containerRes.json()) as { id: string };
  // Step 3: publish
  const publishRes = await fetch(
    `https://graph.facebook.com/v20.0/${input.igUserId}/media_publish?creation_id=${containerId}&access_token=${input.accessToken}`,
    { method: "POST" }
  );
  if (!publishRes.ok) throw new Error(`IG publish failed: ${await publishRes.text()}`);
  const { id } = (await publishRes.json()) as { id: string };
  return { id };
}
