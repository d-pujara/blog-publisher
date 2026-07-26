import Anthropic from "@anthropic-ai/sdk";

let cached: Anthropic | null = null;

export function getAnthropic(): Anthropic {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error(
      "ANTHROPIC_API_KEY is not set. Add it to .env.local — grab one at https://console.anthropic.com/settings/keys"
    );
  }
  if (cached) return cached;
  cached = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
  return cached;
}

// Model selection
export const MODELS = {
  // Fast, cheap — Cmd+K rewrites should feel instant
  fast: "claude-haiku-4-5",
  // Better reasoning — voice fingerprinting, longer-form generation
  smart: "claude-sonnet-4-5",
} as const;
