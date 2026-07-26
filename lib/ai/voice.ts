import { getAnthropic, MODELS } from "./anthropic";
import { stripHtml } from "@/lib/utils";
import type { VoiceProfile } from "@/lib/supabase/types";

interface PostSample {
  title: string;
  content_html: string;
}

const VOICE_SYSTEM = `You are a literary analyst. Given several writing samples from a single author, you produce a structured voice fingerprint that another AI can use to imitate the author's style.

Your output must be valid JSON matching this exact shape:
{
  "summary": "1-2 sentences describing the author's voice as a whole",
  "tone": ["3-6 single-word or short-phrase descriptors"],
  "sentence_patterns": "1-2 sentences describing typical sentence length, rhythm, and structure",
  "vocabulary": "1-2 sentences describing vocabulary level, register, and notable word choices",
  "distinctive_habits": ["3-6 specific habits, phrases, or moves the author uses repeatedly"],
  "do_not": ["3-5 things to avoid because they would sound off-brand for this author"]
}

Be specific and concrete. "Uses metaphor" is weak. "Reaches for kitchen metaphors when describing complex systems (sourdough, mise en place)" is strong.
Return ONLY the JSON object — no preamble, no markdown fencing.`;

export async function generateVoiceProfile(samples: PostSample[]): Promise<VoiceProfile> {
  if (samples.length === 0) {
    throw new Error("Need at least one published post to build a voice profile.");
  }

  const corpus = samples
    .map((s, i) => `## Sample ${i + 1}: ${s.title}\n\n${stripHtml(s.content_html)}`)
    .join("\n\n---\n\n");

  const client = getAnthropic();
  const response = await client.messages.create({
    model: MODELS.smart,
    max_tokens: 1500,
    system: VOICE_SYSTEM,
    messages: [
      {
        role: "user",
        content: `Analyze these ${samples.length} writing sample${samples.length === 1 ? "" : "s"} and return the voice fingerprint JSON:\n\n${corpus}`,
      },
    ],
  });

  const block = response.content.find((b) => b.type === "text");
  if (!block || block.type !== "text") {
    throw new Error("Anthropic returned no text block.");
  }
  const raw = block.text.trim();
  // Strip code fences if model returned any
  const json = raw.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch (e) {
    throw new Error(`Voice profile JSON parse failed: ${(e as Error).message}\n\nRaw: ${raw.slice(0, 300)}`);
  }

  return parsed as VoiceProfile;
}
