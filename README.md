# Blog Publisher

> Write once. Publish everywhere.

A self-hosted blogging platform that lets you author a single post and fan it out to **your personal blog, Medium, Substack, LinkedIn, and Instagram** — each formatted appropriately for the platform.

Built because most "cross-poster" tools either auto-publish via brittle browser automation, are SaaS that holds your tokens, or only target one or two networks. This one favors **realistic, durable adapters** for each platform.

## Features

- ✍️ **Rich-text editor** powered by TipTap with autosave (1.2s debounce)
- 📦 **One source of truth** in Postgres, fan-out to every platform from one screen
- 🌐 **Personal blog** rendered server-side at `/blog/[slug]` with sanitized HTML and OG metadata
- 📨 **Medium** drafts created via the integration token API
- 📧 **Substack** sent as styled HTML email to your unique post-by-email address (via Resend)
- 💼 **LinkedIn** formatted as plain text with Unicode bullets and hashtags, copied to clipboard with a one-click composer launch
- 📸 **Instagram** carousel rendered as 1080×1350 PNG slides via Satori, packaged as a downloadable zip with a ready-to-paste caption — plus optional auto-publish via the Graph API
- 🔐 **Magic-link auth** with single-email allow-list for solo use
- 🎨 **Tailwind v4** design system, light + dark mode, serif reading view

## Why these specific approaches

Most of these platforms have hostile or no public write APIs. Rather than pretending otherwise, each adapter uses the most durable path available:

| Platform | Approach | Why |
|---|---|---|
| Personal blog | Internal `/blog/[slug]` route | The blog *is* this app |
| Medium | Integration token API | Existing tokens still work; new tokens stopped being issued in 2023 |
| Substack | Post-by-email via Resend | No public write API exists; their email gateway is officially supported |
| LinkedIn | Format + clipboard + composer link | Programmatic personal posting requires app approval; deeplink is reliable |
| Instagram | Satori-rendered carousel PNGs | Caption goes in the bundle; auto-publish only works for IG Business accounts |

## Stack

- **Next.js 16** (App Router, Turbopack)
- **React 19**
- **Supabase** (Postgres, Auth, Storage)
- **Tailwind CSS v4**
- **TipTap** rich-text editor
- **Satori** + `next/og` for Instagram carousel image generation
- **Resend** for transactional email
- **Zod** for input validation

## Quick start

### 1. Clone and install

```bash
git clone https://github.com/<your-username>/blog-publisher.git
cd blog-publisher
npm install
```

### 2. Create a Supabase project

1. Sign up at [supabase.com](https://supabase.com) and create a new project.
2. Open the SQL editor, paste the contents of [`supabase/schema.sql`](supabase/schema.sql), and run.
3. Under **Authentication → Providers**, ensure email magic links are enabled.
4. Copy your **Project URL** and **`anon` public key** from **Settings → API**.

### 3. Set up Resend (only needed for Substack)

1. Sign up at [resend.com](https://resend.com).
2. Add a domain and verify the DNS records.
3. Create an API key.

### 4. Configure environment variables

Copy the example file and fill in your values:

```bash
cp .env.local.example .env.local
```

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
ALLOWED_EMAIL=you@example.com
RESEND_API_KEY=re_...
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

`ALLOWED_EMAIL` is the only email permitted to sign in. This app is designed for solo use.

### 5. Run

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), enter your email, and click the magic link.

### 6. Connect platforms

Go to **Settings** and fill in tokens for the platforms you want:

- **Medium**: paste an integration token from [medium.com/me/settings/security](https://medium.com/me/settings/security), then click **Fetch** to grab your user ID.
- **Substack**: in your Substack publication, go to **Settings → Publish → Set up email** to find your unique post-by-email address. Paste it here. Also set the **Resend sender** (must match a verified domain in Resend).
- **LinkedIn**: no setup needed.
- **Instagram**: leave blank to just generate the downloadable carousel. To auto-publish, connect a Facebook Business app with an IG Business account and `instagram_content_publish` permission.

## Architecture

```
app/
├── (app)/             # authenticated UI
│   ├── page.tsx       # dashboard / post list
│   ├── editor/        # TipTap editor + distribute flow
│   └── settings/      # platform connections
├── (auth)/login/      # magic link sign-in
├── blog/              # public personal blog
└── api/
    ├── posts/         # CRUD
    ├── publish/<platform>/  # one route per platform
    ├── instagram/[id]/download/  # zip of carousel
    └── og/instagram/[id]/[slide]/  # Satori image renderer

lib/
├── platforms/         # one adapter per platform (medium, substack, …)
├── formatters/        # HTML → Markdown / LinkedIn plaintext / IG slides
└── supabase/          # browser + server clients, typed schema

proxy.ts               # auth middleware (Next.js 16 renamed from middleware.ts)
supabase/schema.sql    # DB schema with RLS policies
```

## Schema overview

- `posts` — source of truth (title, subtitle, content HTML, slug, status, tags)
- `publications` — record of each fan-out attempt per platform (status, external URL, payload)
- `settings` — per-user platform tokens and author profile

All tables have row-level security enabled; published posts are world-readable, everything else is owner-only.

## Caveats

- **Medium integration tokens** stopped being issued in 2023. If you already have one, it still works.
- **Substack via email** lands as a *draft email* in Substack — you still finalize/schedule there.
- **Instagram auto-publish** requires Facebook Business app review for `instagram_content_publish`. The download path needs nothing.
- This app is designed for solo use; multi-user support would need RLS policy tweaks and an org model.

## Contributing

Issues and PRs welcome. Each platform adapter lives in its own file under `lib/platforms/` — adding a new destination (Bluesky, Mastodon, Threads…) is a matter of writing one adapter and one API route.

## License

MIT — see [LICENSE](LICENSE).
