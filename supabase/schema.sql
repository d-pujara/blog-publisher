-- Blog Publisher schema
-- Run this in the Supabase SQL editor after creating a new project.

create extension if not exists "uuid-ossp";

-- Posts: the source-of-truth content
create table if not exists public.posts (
  id uuid primary key default uuid_generate_v4(),
  author_id uuid not null references auth.users(id) on delete cascade,
  slug text not null,
  title text not null default 'Untitled',
  subtitle text,
  excerpt text,
  cover_image_url text,
  content_html text not null default '',
  tags text[] not null default '{}',
  status text not null default 'draft' check (status in ('draft','published','archived')),
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (author_id, slug)
);

create index if not exists posts_author_status_idx on public.posts (author_id, status, updated_at desc);
create index if not exists posts_published_idx on public.posts (status, published_at desc) where status = 'published';

-- Publications: a record of each fan-out attempt per platform
create table if not exists public.publications (
  id uuid primary key default uuid_generate_v4(),
  post_id uuid not null references public.posts(id) on delete cascade,
  platform text not null check (platform in ('blog','medium','substack','linkedin','instagram')),
  status text not null default 'pending' check (status in ('pending','sent','published','failed','manual')),
  external_url text,
  external_id text,
  payload jsonb,
  error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  unique (post_id, platform)
);

create index if not exists publications_post_idx on public.publications (post_id);

-- Settings: per-user API tokens and config
create table if not exists public.settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  medium_token text,
  medium_user_id text,
  substack_post_email text,
  resend_from_email text,
  linkedin_handle text,
  instagram_access_token text,
  instagram_user_id text,
  blog_author_name text,
  blog_author_bio text,
  updated_at timestamptz not null default now()
);

-- Updated_at trigger
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists posts_touch_updated_at on public.posts;
create trigger posts_touch_updated_at before update on public.posts
  for each row execute function public.touch_updated_at();

drop trigger if exists settings_touch_updated_at on public.settings;
create trigger settings_touch_updated_at before update on public.settings
  for each row execute function public.touch_updated_at();

-- Row-level security: each user owns their own data; published posts are world-readable
alter table public.posts enable row level security;
alter table public.publications enable row level security;
alter table public.settings enable row level security;

drop policy if exists "posts: owner full access" on public.posts;
create policy "posts: owner full access" on public.posts
  for all using (auth.uid() = author_id) with check (auth.uid() = author_id);

drop policy if exists "posts: published readable" on public.posts;
create policy "posts: published readable" on public.posts
  for select using (status = 'published');

drop policy if exists "publications: owner full access" on public.publications;
create policy "publications: owner full access" on public.publications
  for all using (
    exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid())
  ) with check (
    exists (select 1 from public.posts p where p.id = post_id and p.author_id = auth.uid())
  );

drop policy if exists "settings: owner only" on public.settings;
create policy "settings: owner only" on public.settings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Storage bucket for cover images
insert into storage.buckets (id, name, public)
values ('post-covers', 'post-covers', true)
on conflict (id) do nothing;

drop policy if exists "post-covers: public read" on storage.objects;
create policy "post-covers: public read" on storage.objects
  for select using (bucket_id = 'post-covers');

drop policy if exists "post-covers: owner upload" on storage.objects;
create policy "post-covers: owner upload" on storage.objects
  for insert with check (bucket_id = 'post-covers' and auth.uid() is not null);

drop policy if exists "post-covers: owner delete" on storage.objects;
create policy "post-covers: owner delete" on storage.objects
  for delete using (bucket_id = 'post-covers' and auth.uid() is not null);
