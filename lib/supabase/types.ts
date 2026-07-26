export type PostStatus = "draft" | "published" | "archived";
export type Platform = "blog" | "medium" | "substack" | "linkedin" | "instagram";
export type PublicationStatus = "pending" | "sent" | "published" | "failed" | "manual";

export interface Post {
  id: string;
  author_id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  excerpt: string | null;
  cover_image_url: string | null;
  content_html: string;
  tags: string[];
  status: PostStatus;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Publication {
  id: string;
  post_id: string;
  platform: Platform;
  status: PublicationStatus;
  external_url: string | null;
  external_id: string | null;
  payload: Record<string, unknown> | null;
  error: string | null;
  created_at: string;
  sent_at: string | null;
}

export interface VoiceProfile {
  summary: string;
  tone: string[];
  sentence_patterns: string;
  vocabulary: string;
  distinctive_habits: string[];
  do_not: string[];
}

export interface Settings {
  user_id: string;
  medium_token: string | null;
  medium_user_id: string | null;
  substack_post_email: string | null;
  resend_from_email: string | null;
  linkedin_handle: string | null;
  instagram_access_token: string | null;
  instagram_user_id: string | null;
  blog_author_name: string | null;
  blog_author_bio: string | null;
  voice_profile: VoiceProfile | null;
  voice_updated_at: string | null;
  updated_at: string;
}
