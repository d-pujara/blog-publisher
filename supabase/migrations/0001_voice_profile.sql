-- Migration: add voice profile fields to settings
-- Run in Supabase SQL editor.

alter table public.settings
  add column if not exists voice_profile jsonb,
  add column if not exists voice_updated_at timestamptz;

comment on column public.settings.voice_profile is
  'AI-derived voice profile: tone, common phrases, sentence patterns. Used to match user voice in AI rewrites and platform-specific captions.';
