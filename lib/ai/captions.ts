import { getAnthropic, MODELS } from "./anthropic";
import { buildSystemPrompt, buildPlatformInstructions, type PostContext } from "./actions";
import { stripHtml } from "@/lib/utils";
import type { Platform, VoiceProfile } from "@/lib/supabase/types";

// captions.ts accepts the spec's "twitter" branch even though Platform does not
// currently include it — keeps the surface forward-compatible.
export type CaptionPlatform = Platform | "twitter";

export interface CaptionRequest {
  platform: CaptionPlatform;
  post: {
    title: string;
    subtitle?: string | null;
    excerpt?: string | null;
    content_html: string;
    tags?: string[];
    canonical_url?: string;
  };
  voice: VoiceProfile | null;
  author?: { name?: string | null; bio?: string | null };
}

export interface CaptionResponse {
  caption: string;
  substack_body?: string;
  tweet_thread?: string[];
  char_count: number;
  warnings: string[];
}

const PLATFORM_LIMITS: Record<CaptionPlatform, { soft?: number; hard?: number }> = {
  linkedin: { soft: 1500, hard: 3000 },
  instagram: { soft: 1000, hard: 2200 },
  twitter: { hard: 280 },
  substack: { soft: 300 },
  medium: { soft: 400 },
  blog: { soft: 160, hard: 160 },
};

function buildCaptionUserPrompt(req: CaptionRequest): string {
  const { post, platform } = req;
  const fullText = stripHtml(post.content_html ?? "");
  const tagsLine = post.tags && post.tags.length > 0 ? `\nTags: ${post.tags.join(", ")}` : "";
  const subtitleLine = post.subtitle ? `\nSubtitle: ${post.subtitle}` : "";
  const excerptLine = post.excerpt ? `\nExcerpt: ${post.excerpt}` : "";
  const urlLine = post.canonical_url ? `\nCanonical URL: ${post.canonical_url}` : "";

  return `Generate a caption for the **${platform}** distribution of the following blog post.

# Post
Title: ${post.title}${subtitleLine}${tagsLine}${excerptLine}${urlLine}

Body:
${fullText || "(empty)"}

# Platform instructions
${buildPlatformInstructions(platform)}

# Output format
Return ONLY a JSON object — no preamble, no markdown fencing, no commentary. Shape:
{
  "caption": "the platform-appropriate caption text"${
    platform === "substack" ? `,\n  "substack_body": "the full 600-1500 word newsletter body in plain prose"` : ""
  }${
    platform === "twitter"
      ? `,\n  "tweet_thread": ["tweet 1", "tweet 2", ...]  // optional, only if the post warrants a thread`
      : ""
  }
}

Do not include char_count or warnings — those are computed locally.`;
}

function stripCodeFences(raw: string): string {
  return raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
}

function computeWarnings(platform: CaptionPlatform, parsed: Pick<CaptionResponse, "caption" | "tweet_thread" | "substack_body">): string[] {
  const warnings: string[] = [];
  const limits = PLATFORM_LIMITS[platform];
  const len = parsed.caption?.length ?? 0;

  if (limits?.hard && len > limits.hard) {
    warnings.push(`Caption is ${len} characters; ${platform} limit is ${limits.hard}.`);
  } else if (limits?.soft && len > limits.soft * 1.25) {
    warnings.push(`Caption is ${len} characters; recommended max for ${platform} is around ${limits.soft}.`);
  }

  if (platform === "twitter" && parsed.tweet_thread) {
    parsed.tweet_thread.forEach((t, i) => {
      if (t.length > 280) {
        warnings.push(`Thread tweet ${i + 1} is ${t.length} characters (over 280).`);
      }
    });
  }

  if (platform === "substack") {
    const bodyWords = parsed.substack_body ? parsed.substack_body.trim().split(/\s+/).length : 0;
    if (!parsed.substack_body) {
      warnings.push("Substack body missing.");
    } else if (bodyWords < 400) {
      warnings.push(`Substack body is only ${bodyWords} words; aim for 600-1500.`);
    } else if (bodyWords > 1800) {
      warnings.push(`Substack body is ${bodyWords} words; recommended max around 1500.`);
    }
  }

  if (platform === "instagram") {
    const emojiMatches = parsed.caption.match(/\p{Extended_Pictographic}/gu) ?? [];
    if (emojiMatches.length > 3) {
      warnings.push(`Caption uses ${emojiMatches.length} emojis; keep it to 3 max for Instagram.`);
    }
  }

  return warnings;
}

export async function generateCaption(req: CaptionRequest): Promise<CaptionResponse> {
  const postContext: PostContext = {
    title: req.post.title,
    subtitle: req.post.subtitle ?? null,
    tags: req.post.tags ?? [],
    content_html: req.post.content_html,
    author_name: req.author?.name ?? null,
    author_bio: req.author?.bio ?? null,
  };

  const systemBase = buildSystemPrompt(req.voice, postContext);
  const system = `${systemBase}

# Task
You are writing a platform-specific caption that lives outside the post — a teaser that drives readers back to the canonical URL. Match the author's voice from the voice profile above. Never invent facts that aren't in the post.`;

  const userPrompt = buildCaptionUserPrompt(req);

  const client = getAnthropic();
  const response = await client.messages.create({
    model: MODELS.smart,
    max_tokens: 4096,
    // Cache the system prompt — repeated regenerations for the same post should reuse it
    system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: userPrompt }],
  });

  const block = response.content.find((b) => b.type === "text");
  if (!block || block.type !== "text") {
    throw new Error("Anthropic returned no text block for caption generation.");
  }
  const raw = block.text;
  const json = stripCodeFences(raw);

  let parsed: {
    caption?: string;
    substack_body?: string;
    tweet_thread?: string[];
  };
  try {
    parsed = JSON.parse(json);
  } catch (e) {
    throw new Error(
      `Caption JSON parse failed: ${(e as Error).message}\n\nRaw model output:\n${raw.slice(0, 800)}`
    );
  }

  if (typeof parsed.caption !== "string" || parsed.caption.length === 0) {
    throw new Error(`Caption response missing "caption" field.\n\nRaw model output:\n${raw.slice(0, 800)}`);
  }

  const result: CaptionResponse = {
    caption: parsed.caption,
    char_count: parsed.caption.length,
    warnings: [],
  };
  if (req.platform === "substack" && typeof parsed.substack_body === "string") {
    result.substack_body = parsed.substack_body;
  }
  if (
    req.platform === "twitter" &&
    Array.isArray(parsed.tweet_thread) &&
    parsed.tweet_thread.every((t): t is string => typeof t === "string")
  ) {
    result.tweet_thread = parsed.tweet_thread;
  }
  result.warnings = computeWarnings(req.platform, result);

  return result;
}
