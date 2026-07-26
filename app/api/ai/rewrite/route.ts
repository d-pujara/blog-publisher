import { type NextRequest } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getAnthropic, MODELS } from "@/lib/ai/anthropic";
import { buildSystemPrompt, buildUserPrompt } from "@/lib/ai/actions";

export const runtime = "nodejs";

const BodySchema = z.object({
  action: z.enum([
    "rewrite",
    "tighten",
    "expand",
    "tone-casual",
    "tone-formal",
    "tone-punchy",
    "tone-reflective",
    "substack",
    "linkedin",
    "twitter",
    "instagram",
    "custom",
  ]),
  text: z.string().min(1),
  customPrompt: z.string().optional(),
  postId: z.string().uuid().optional(),
});

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return new Response("Unauthorized", { status: 401 });

  const body = await request.json();
  const parsed = BodySchema.safeParse(body);
  if (!parsed.success) {
    return new Response(parsed.error.message, { status: 400 });
  }
  const { action, text, customPrompt, postId } = parsed.data;

  // Pull voice profile + author bio + (if postId provided) the full post for context
  const [{ data: settings }, postResult] = await Promise.all([
    supabase
      .from("settings")
      .select("voice_profile, blog_author_name, blog_author_bio")
      .eq("user_id", user.id)
      .maybeSingle(),
    postId
      ? supabase
          .from("posts")
          .select("title, subtitle, tags, content_html")
          .eq("id", postId)
          .eq("author_id", user.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  const postContext = postResult.data
    ? {
        title: postResult.data.title,
        subtitle: postResult.data.subtitle,
        tags: postResult.data.tags ?? [],
        content_html: postResult.data.content_html,
        author_name: settings?.blog_author_name ?? null,
        author_bio: settings?.blog_author_bio ?? null,
      }
    : null;

  const system = buildSystemPrompt(settings?.voice_profile ?? null, postContext);
  const userPrompt = buildUserPrompt(action, text, customPrompt);

  let client;
  try {
    client = getAnthropic();
  } catch (e) {
    return new Response((e as Error).message, { status: 500 });
  }

  // Streaming response — client reads chunks as plain text
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      try {
        const responseStream = await client.messages.stream({
          model: MODELS.fast,
          max_tokens: 2048,
          // Cache the system prompt so subsequent Cmd+K calls reuse it cheaply
          system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
          messages: [{ role: "user", content: userPrompt }],
        });

        for await (const event of responseStream) {
          if (
            event.type === "content_block_delta" &&
            event.delta.type === "text_delta"
          ) {
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
        controller.close();
      } catch (e) {
        controller.enqueue(encoder.encode(`\n\n[ERROR: ${(e as Error).message}]`));
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-cache",
      "X-Accel-Buffering": "no",
    },
  });
}
