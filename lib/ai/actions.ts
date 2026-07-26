import type { Platform, VoiceProfile } from "@/lib/supabase/types";
import { stripHtml } from "@/lib/utils";

export interface PostContext {
  title: string;
  subtitle?: string | null;
  tags?: string[];
  content_html?: string;
  author_name?: string | null;
  author_bio?: string | null;
}

export type AIAction =
  | "rewrite"
  | "tighten"
  | "expand"
  | "tone-casual"
  | "tone-formal"
  | "tone-punchy"
  | "tone-reflective"
  | "substack"
  | "linkedin"
  | "twitter"
  | "instagram"
  | "custom";

export interface ActionMeta {
  id: AIAction;
  label: string;
  description: string;
  group: "edit" | "tone" | "platform" | "other";
}

export const ACTIONS: ActionMeta[] = [
  { id: "rewrite", label: "Rewrite", description: "Improve clarity, keep meaning", group: "edit" },
  { id: "tighten", label: "Tighten", description: "Make more concise", group: "edit" },
  { id: "expand", label: "Expand", description: "Add detail and context", group: "edit" },
  { id: "tone-casual", label: "Casual", description: "More conversational", group: "tone" },
  { id: "tone-formal", label: "Formal", description: "More polished", group: "tone" },
  { id: "tone-punchy", label: "Punchy", description: "Short, declarative", group: "tone" },
  { id: "tone-reflective", label: "Reflective", description: "Thoughtful, exploratory", group: "tone" },
  { id: "linkedin", label: "For LinkedIn", description: "Short hook + line breaks", group: "platform" },
  { id: "twitter", label: "For X / Twitter", description: "Under 280 chars, sharp", group: "platform" },
  { id: "instagram", label: "For Instagram", description: "Emoji-friendly, hook-first", group: "platform" },
  { id: "substack", label: "For Substack", description: "Long-form, narrative", group: "platform" },
  { id: "custom", label: "Custom…", description: "Describe what you want", group: "other" },
];

function voiceBlock(voice: VoiceProfile | null): string {
  if (!voice) {
    return "The author's voice profile has not been built yet. Match the existing tone of the selected text.";
  }
  return `# Voice profile (match this exactly)

Summary: ${voice.summary}

Tone: ${voice.tone.join(", ")}

Sentence patterns: ${voice.sentence_patterns}

Vocabulary: ${voice.vocabulary}

Distinctive habits:
${voice.distinctive_habits.map((h) => `- ${h}`).join("\n")}

Avoid:
${voice.do_not.map((d) => `- ${d}`).join("\n")}`;
}

function authorBlock(post: PostContext | null): string {
  if (!post || (!post.author_name && !post.author_bio)) return "";
  return `# Author
${post.author_name ?? "Anonymous"}${post.author_bio ? `\n${post.author_bio}` : ""}`;
}

function postBlock(post: PostContext | null): string {
  if (!post) return "";
  const fullText = post.content_html ? stripHtml(post.content_html) : "";
  return `# This post (the selected text is a snippet from this)
Title: ${post.title || "Untitled"}${post.subtitle ? `\nSubtitle: ${post.subtitle}` : ""}${post.tags && post.tags.length > 0 ? `\nTags: ${post.tags.join(", ")}` : ""}

Full draft so far:
${fullText || "(empty — the author hasn't written the rest yet)"}`;
}

export function buildSystemPrompt(voice: VoiceProfile | null, post: PostContext | null = null): string {
  const blocks = [
    `You are an editor for the author's blog. You make precise edits while preserving their authentic voice and respecting the surrounding context of the post.`,
    voiceBlock(voice),
    authorBlock(post),
    postBlock(post),
    `# Rules
- Return ONLY the rewritten text. No preamble, no explanations, no markdown fencing, no quotes around the output.
- Preserve any markdown formatting (headers, lists, links) that was in the input.
- Never invent facts, sources, or quotes that weren't in the original or in the post context above.
- Keep the author's distinctive phrasing where it works — only change what improves the writing.
- The selected text is part of the larger post above; make sure your rewrite fits coherently with the surrounding paragraphs.`,
  ].filter(Boolean);
  return blocks.join("\n\n");
}

export function buildPlatformInstructions(platform: Platform | "twitter"): string {
  switch (platform) {
    case "linkedin":
      return `Format the caption as a LinkedIn post. Open with a strong hook on the first line — something that stops the scroll. Use 3-6 short paragraphs separated by blank lines (LinkedIn renders line breaks). Aim for 800-1500 characters. End with a question or a strong declarative line that invites engagement. No hashtag walls — at most 3 relevant tags at the end.`;
    case "instagram":
      return `Format the caption for Instagram. The first line must be the hook — it has to survive the "more" truncation. Use line breaks between thoughts. Stay between 600-1000 characters. Use at most 3 emojis total, placed intentionally. End with a soft call to engage (save, share, comment). Hashtags optional and minimal.`;
    case "twitter":
      return `Write a single tweet under 280 characters that distills the core idea. Sharp, declarative, no hedging. If the source post is long enough to warrant it, also return a "tweet_thread" array of 3-7 tweets — each under 280 characters, numbered implicitly by order, the first tweet being the hook. Omit "tweet_thread" entirely for short posts.`;
    case "substack":
      return `Return two things: a short "caption" (under 300 characters) suitable for a subject-line preview or social tease, AND a "substack_body" that is a full newsletter-length essay (600-1500 words) in the author's voice. The substack_body should expand the post's ideas with narrative, examples, and a clear arc — not just a summary. Plain prose, no markdown headers.`;
    case "medium":
      return `Write a brief social-share intro caption (200-400 characters) that frames the post and invites the reader to click through. Conversational, no marketing-speak.`;
    case "blog":
      return `Write a 1-2 sentence pull-quote suitable for an SEO meta description. Under 160 characters. Clear, specific, no clickbait.`;
  }
}

export function buildUserPrompt(action: AIAction, selectedText: string, customPrompt?: string): string {
  const instruction = (() => {
    switch (action) {
      case "rewrite":
        return "Rewrite the following text to be clearer and more effective, in the author's voice.";
      case "tighten":
        return "Make the following text as concise as possible while preserving meaning. Remove filler words, redundant phrases, and any sentence that doesn't earn its place.";
      case "expand":
        return "Expand the following text with more concrete detail, examples, or context. Don't pad — every added sentence should add real substance.";
      case "tone-casual":
        return "Rewrite the following text in a more casual, conversational tone. Use contractions, shorter sentences, and a relaxed register.";
      case "tone-formal":
        return "Rewrite the following text in a more formal, polished register. Avoid contractions and slang.";
      case "tone-punchy":
        return "Rewrite the following text to be punchy and declarative. Short sentences. Strong verbs. No hedging.";
      case "tone-reflective":
        return "Rewrite the following text in a more reflective, exploratory tone. Allow the writing to wander a bit and arrive at insight.";
      case "linkedin":
        return "Rewrite the following text as a LinkedIn post. Lead with a strong hook in the first line. Use line breaks between thoughts. Aim for 800-1500 characters. End with a question or call to engage.";
      case "twitter":
        return "Distill the core idea of the following text into a single tweet under 280 characters. Sharp, declarative, no hedging.";
      case "instagram":
        return "Rewrite the following text as an Instagram caption. Hook in the first line that survives the 'see more' fold. Use line breaks. Sparing, intentional emoji (no more than 3-4 total). End with a call to action.";
      case "substack":
        return "Expand the following text into a Substack-ready essay section. Build a narrative arc with concrete detail. Use 2-4 paragraphs. The voice should feel like a personal newsletter, not a corporate blog.";
      case "custom":
        return customPrompt ?? "Rewrite the following text.";
    }
  })();

  return `${instruction}

---

${selectedText}`;
}
