"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  RefreshCw,
  Loader2,
  Upload,
  Link as LinkIcon,
  Pin,
  BookOpen,
  Flame,
  FileText,
  PenLine,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { formatDate } from "@/lib/utils";
import type { Post, Settings, VoiceProfile } from "@/lib/supabase/types";

interface Stats {
  total_posts: number;
  published_posts: number;
  draft_posts: number;
  total_words: number;
  top_words: { word: string; count: number }[];
  top_tags: { tag: string; count: number }[];
  streak_days: number;
  voice_freshness_days: number | null;
}

interface CorpusPost {
  id: string;
  title: string;
  updated_at: string;
  included: boolean;
}

export function MeClient({
  initialSettings,
  initialPosts,
}: {
  initialSettings: Settings | null;
  initialPosts: Post[];
}) {
  const router = useRouter();
  const voice: VoiceProfile | null = initialSettings?.voice_profile ?? null;
  const voiceUpdatedAt: string | null = initialSettings?.voice_updated_at ?? null;

  const [voiceLoading, setVoiceLoading] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const [stats, setStats] = useState<Stats | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);

  const [corpus, setCorpus] = useState<CorpusPost[]>([]);
  const [corpusLoading, setCorpusLoading] = useState(true);

  // Fetch stats once on mount.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/me/stats");
        if (!res.ok) throw new Error(await res.text());
        const data = (await res.json()) as Stats;
        if (!cancelled) setStats(data);
      } catch {
        if (!cancelled) setStats(null);
      } finally {
        if (!cancelled) setStatsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Fetch the reference corpus list.
  const loadCorpus = useCallback(async () => {
    setCorpusLoading(true);
    try {
      const res = await fetch("/api/me/reference-corpus");
      if (!res.ok) throw new Error(await res.text());
      const data = (await res.json()) as { posts: CorpusPost[] };
      setCorpus(data.posts ?? []);
    } catch {
      // Fall back to the initial server-rendered posts so the section isn't
      // empty if the endpoint hiccups.
      setCorpus(
        initialPosts.map((p) => ({
          id: p.id,
          title: p.title || "Untitled",
          updated_at: p.updated_at,
          included: true,
        }))
      );
    } finally {
      setCorpusLoading(false);
    }
  }, [initialPosts]);

  useEffect(() => {
    void loadCorpus();
  }, [loadCorpus]);

  async function buildVoiceProfile() {
    setVoiceLoading(true);
    setVoiceError(null);
    try {
      const res = await fetch("/api/ai/voice-fingerprint", { method: "POST" });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error ?? "Voice fingerprint failed");
      router.refresh();
    } catch (e) {
      setVoiceError(e instanceof Error ? e.message : String(e));
    } finally {
      setVoiceLoading(false);
    }
  }

  async function toggleCorpus(postId: string, included: boolean) {
    // Optimistic update.
    setCorpus((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, included } : p))
    );
    try {
      const res = await fetch("/api/me/reference-corpus", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ post_id: postId, included }),
      });
      if (!res.ok) throw new Error(await res.text());
    } catch {
      // Revert on failure.
      setCorpus((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, included: !included } : p))
      );
    }
  }

  return (
    <div className="mx-auto max-w-3xl p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Your voice</h1>
        <p className="text-sm text-[var(--color-muted)] mt-1">
          What the AI knows about how you write.
        </p>
      </div>

      <div className="flex flex-col gap-4">
        <HeroCard
          voice={voice}
          loading={voiceLoading}
          onBuild={buildVoiceProfile}
        />

        {(voice || voiceError) && (
          <FingerprintCard
            voice={voice}
            updatedAt={voiceUpdatedAt}
            loading={voiceLoading}
            error={voiceError}
            onRefresh={buildVoiceProfile}
          />
        )}

        <StatsCard stats={stats} loading={statsLoading} />

        <ReferenceCorpusCard
          posts={corpus}
          loading={corpusLoading}
          onToggle={toggleCorpus}
        />

        <IdentityCard
          name={initialSettings?.blog_author_name ?? null}
          bio={initialSettings?.blog_author_bio ?? null}
        />

        <AddToMemoryCard />
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                   HERO                                     */
/* -------------------------------------------------------------------------- */

function HeroCard({
  voice,
  loading,
  onBuild,
}: {
  voice: VoiceProfile | null;
  loading: boolean;
  onBuild: () => void;
}) {
  return (
    <Card>
      <CardContent className="pt-6">
        {voice ? (
          <p className="font-serif text-2xl leading-relaxed text-[var(--color-fg)]">
            {voice.summary}
          </p>
        ) : (
          <div className="flex flex-col items-start gap-3 py-4">
            <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--color-muted-bg)]">
              <Sparkles className="h-5 w-5 text-[var(--color-accent)]" />
            </div>
            <div>
              <h2 className="font-serif text-xl text-[var(--color-fg)]">
                We haven&apos;t learned your voice yet.
              </h2>
              <p className="text-sm text-[var(--color-muted)] mt-1 max-w-md">
                Once you have a post or two, we&apos;ll fingerprint your style so
                the AI writes the way you write.
              </p>
            </div>
            <Button onClick={onBuild} disabled={loading} className="mt-1">
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Analyzing…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" /> Build my voice profile
                </>
              )}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/*                                FINGERPRINT                                 */
/* -------------------------------------------------------------------------- */

function FingerprintCard({
  voice,
  updatedAt,
  loading,
  error,
  onRefresh,
}: {
  voice: VoiceProfile | null;
  updatedAt: string | null;
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[var(--color-muted)]" />
              Fingerprint
            </CardTitle>
            <CardDescription>
              The voice signal the AI matches when it writes for you.
              {updatedAt && (
                <span className="block mt-0.5 text-[var(--color-muted)]">
                  Updated {formatDate(updatedAt)}
                </span>
              )}
            </CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={onRefresh}
            disabled={loading}
          >
            {loading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Refreshing…
              </>
            ) : (
              <>
                <RefreshCw className="h-3.5 w-3.5" /> Refresh
              </>
            )}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {error && (
          <div className="mb-3 rounded-md bg-[var(--color-danger)]/5 p-3 text-xs text-[var(--color-danger)]">
            {error}
          </div>
        )}
        {voice && (
          <div className="flex flex-col gap-4 text-sm">
            {voice.tone.length > 0 && (
              <Block label="Tone">
                <div className="flex flex-wrap gap-1.5">
                  {voice.tone.map((t) => (
                    <Badge key={t} tone="neutral">
                      {t}
                    </Badge>
                  ))}
                </div>
              </Block>
            )}
            {voice.sentence_patterns && (
              <Block label="Sentence patterns">
                <p className="leading-relaxed text-[var(--color-fg)]">
                  {voice.sentence_patterns}
                </p>
              </Block>
            )}
            {voice.vocabulary && (
              <Block label="Vocabulary">
                <p className="leading-relaxed text-[var(--color-fg)]">
                  {voice.vocabulary}
                </p>
              </Block>
            )}
            {voice.distinctive_habits.length > 0 && (
              <Block label="Distinctive habits">
                <ul className="list-disc pl-5 space-y-1 leading-relaxed text-[var(--color-fg)]">
                  {voice.distinctive_habits.map((h, i) => (
                    <li key={i}>{h}</li>
                  ))}
                </ul>
              </Block>
            )}
            {voice.do_not.length > 0 && (
              <Block label="Avoid">
                <ul className="list-disc pl-5 space-y-1 leading-relaxed text-[var(--color-fg)]">
                  {voice.do_not.map((d, i) => (
                    <li key={i}>{d}</li>
                  ))}
                </ul>
              </Block>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Block({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-wider text-[var(--color-muted)] mb-1.5">
        {label}
      </p>
      {children}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                                  STATS                                     */
/* -------------------------------------------------------------------------- */

function StatsCard({ stats, loading }: { stats: Stats | null; loading: boolean }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-[var(--color-muted)]" />
          Writing stats
        </CardTitle>
        <CardDescription>Your output, by the numbers.</CardDescription>
      </CardHeader>
      <CardContent>
        {loading && !stats ? (
          <div className="flex items-center gap-2 py-2 text-sm text-[var(--color-muted)]">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading…
          </div>
        ) : !stats ? (
          <p className="py-2 text-sm text-[var(--color-muted)]">
            Couldn&apos;t load stats right now.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
              <StatTile
                label="Posts"
                value={stats.total_posts}
                icon={<FileText className="h-3.5 w-3.5" />}
              />
              <StatTile
                label="Words"
                value={stats.total_words.toLocaleString()}
                icon={<PenLine className="h-3.5 w-3.5" />}
              />
              <StatTile
                label="Streak"
                value={`${stats.streak_days}d`}
                icon={<Flame className="h-3.5 w-3.5" />}
              />
              <StatTile
                label="Drafts"
                value={stats.draft_posts}
              />
            </div>

            {stats.top_words.length > 0 && (
              <div className="mb-4">
                <p className="text-[10px] uppercase tracking-wider text-[var(--color-muted)] mb-2">
                  Top words
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {stats.top_words.map((w) => (
                    <span
                      key={w.word}
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--color-muted-bg)] px-2 py-0.5 text-xs text-[var(--color-fg)]"
                    >
                      <span>{w.word}</span>
                      <span className="text-[var(--color-muted)]">{w.count}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {stats.top_tags.length > 0 && (
              <div>
                <p className="text-[10px] uppercase tracking-wider text-[var(--color-muted)] mb-2">
                  Top tags
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {stats.top_tags.map((t) => (
                    <span
                      key={t.tag}
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--color-accent)]/10 px-2 py-0.5 text-xs text-[var(--color-accent)]"
                    >
                      <span>{t.tag}</span>
                      <span className="opacity-70">{t.count}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function StatTile({
  label,
  value,
  icon,
}: {
  label: string;
  value: number | string;
  icon?: React.ReactNode;
}) {
  return (
    <div className="rounded-[var(--radius)] border border-[var(--color-border)] bg-[var(--color-bg)] p-3">
      <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-[var(--color-muted)]">
        {icon}
        <span>{label}</span>
      </div>
      <p className="mt-1 font-serif text-2xl text-[var(--color-fg)]">{value}</p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*                            REFERENCE CORPUS                                */
/* -------------------------------------------------------------------------- */

function ReferenceCorpusCard({
  posts,
  loading,
  onToggle,
}: {
  posts: CorpusPost[];
  loading: boolean;
  onToggle: (id: string, included: boolean) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Reference corpus</CardTitle>
        <CardDescription>
          Which of your posts the AI is allowed to learn from. Turn one off if
          it doesn&apos;t represent how you write today.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center gap-2 py-2 text-sm text-[var(--color-muted)]">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading…
          </div>
        ) : posts.length === 0 ? (
          <p className="py-2 text-sm text-[var(--color-muted)]">
            No posts yet. Once you write some, they&apos;ll appear here.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--color-border)]">
            {posts.map((p) => (
              <li
                key={p.id}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-[var(--color-fg)]">
                    {p.title || "Untitled"}
                  </p>
                  <p className="text-xs text-[var(--color-muted)]">
                    Updated {formatDate(p.updated_at)}
                  </p>
                </div>
                <Toggle
                  checked={p.included}
                  onChange={(v) => onToggle(p.id, v)}
                  label="AI uses this"
                />
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[var(--color-muted)] select-none">
      <span>{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={[
          "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors",
          checked
            ? "bg-[var(--color-accent)]"
            : "bg-[var(--color-muted-bg)] border border-[var(--color-border)]",
        ].join(" ")}
      >
        <span
          className={[
            "inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform",
            checked ? "translate-x-[18px]" : "translate-x-[3px]",
          ].join(" ")}
        />
      </button>
    </label>
  );
}

/* -------------------------------------------------------------------------- */
/*                                  IDENTITY                                  */
/* -------------------------------------------------------------------------- */

function IdentityCard({
  name,
  bio,
}: {
  name: string | null;
  bio: string | null;
}) {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <CardTitle>Identity</CardTitle>
            <CardDescription>How you appear in published work.</CardDescription>
          </div>
          <Link
            href="/settings"
            className="text-xs text-[var(--color-accent)] underline-offset-2 hover:underline"
          >
            Edit in Settings
          </Link>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-3 text-sm">
        <div>
          <p className="text-[10px] uppercase tracking-wider text-[var(--color-muted)] mb-1">
            Name
          </p>
          {name ? (
            <p className="text-[var(--color-fg)]">{name}</p>
          ) : (
            <p className="text-[var(--color-muted)] italic">Not set</p>
          )}
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-wider text-[var(--color-muted)] mb-1">
            Bio
          </p>
          {bio ? (
            <p className="leading-relaxed text-[var(--color-fg)]">{bio}</p>
          ) : (
            <p className="text-[var(--color-muted)] italic">Not set</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

/* -------------------------------------------------------------------------- */
/*                              ADD TO MEMORY                                 */
/* -------------------------------------------------------------------------- */

function AddToMemoryCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Add to memory</CardTitle>
        <CardDescription>
          Teach the AI more about how you write. Coming soon.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <Button variant="outline" size="md" disabled className="justify-start">
            <Upload className="h-4 w-4" /> Upload docs
          </Button>
          <Button variant="outline" size="md" disabled className="justify-start">
            <LinkIcon className="h-4 w-4" /> Link writing
          </Button>
          <Button variant="outline" size="md" disabled className="justify-start">
            <Pin className="h-4 w-4" /> Pin examples
          </Button>
        </div>
        <p className="mt-3 text-xs text-[var(--color-muted)]">
          Coming soon — bring outside writing into your voice profile.
        </p>
      </CardContent>
    </Card>
  );
}
