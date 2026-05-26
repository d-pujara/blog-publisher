// LinkedIn adapter — uses the "draft + deeplink" approach. We return the
// formatted text and a composer URL; the UI copies the text to clipboard
// and opens the composer for one-click paste-and-publish.

import { htmlToLinkedIn } from "@/lib/formatters/html-to-linkedin";

export interface LinkedInDraftInput {
  title: string;
  contentHtml: string;
  tags: string[];
  canonicalUrl?: string;
}

export interface LinkedInDraftResult {
  text: string;
  composerUrl: string;
  shareUrl?: string;
}

export function buildLinkedInDraft(input: LinkedInDraftInput): LinkedInDraftResult {
  const text = htmlToLinkedIn(input.contentHtml, {
    hashtags: input.tags,
    ctaUrl: input.canonicalUrl,
  });
  const composerUrl = "https://www.linkedin.com/feed/?shareActive=true";
  const shareUrl = input.canonicalUrl
    ? `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(input.canonicalUrl)}`
    : undefined;
  return { text, composerUrl, shareUrl };
}
