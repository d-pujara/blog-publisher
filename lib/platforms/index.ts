import type { Platform } from "@/lib/supabase/types";

export interface PlatformMeta {
  id: Platform;
  name: string;
  description: string;
  mode: "api" | "email" | "deeplink" | "internal";
  requiresSetup: string[];
}

export const PLATFORMS: Record<Platform, PlatformMeta> = {
  blog: {
    id: "blog",
    name: "Personal blog",
    description: "Publish to your /blog route on this site",
    mode: "internal",
    requiresSetup: [],
  },
  medium: {
    id: "medium",
    name: "Medium",
    description: "Creates a draft via integration token API",
    mode: "api",
    requiresSetup: ["medium_token"],
  },
  substack: {
    id: "substack",
    name: "Substack",
    description: "Sends as styled HTML email to your post-by-email address",
    mode: "email",
    requiresSetup: ["substack_post_email", "resend_from_email", "RESEND_API_KEY"],
  },
  linkedin: {
    id: "linkedin",
    name: "LinkedIn",
    description: "Copy formatted text to clipboard, opens LinkedIn composer",
    mode: "deeplink",
    requiresSetup: [],
  },
  instagram: {
    id: "instagram",
    name: "Instagram",
    description: "Generates a carousel of PNGs + caption; optional auto-publish via Graph API",
    mode: "api",
    requiresSetup: [],
  },
};

export const PLATFORM_ORDER: Platform[] = ["blog", "medium", "substack", "linkedin", "instagram"];
