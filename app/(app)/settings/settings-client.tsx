"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import type { Settings } from "@/lib/supabase/types";
import { CheckCircle2 } from "lucide-react";

const EMPTY: Partial<Settings> = {
  medium_token: "",
  medium_user_id: "",
  substack_post_email: "",
  resend_from_email: "",
  linkedin_handle: "",
  instagram_access_token: "",
  instagram_user_id: "",
  blog_author_name: "",
  blog_author_bio: "",
};

export function SettingsClient({ initialSettings }: { initialSettings: Settings | null }) {
  const [s, setS] = useState<Partial<Settings>>({ ...EMPTY, ...initialSettings });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  function patch<K extends keyof Settings>(k: K, v: Settings[K] | string) {
    setS((p) => ({ ...p, [k]: v === "" ? null : v }));
  }

  async function fetchMediumUserId() {
    if (!s.medium_token) return;
    const res = await fetch("/api/publish/medium/whoami", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: s.medium_token }),
    });
    const json = await res.json();
    if (res.ok && json.userId) {
      patch("medium_user_id", json.userId);
    } else {
      alert(json.error ?? "Failed to fetch Medium user ID");
    }
  }

  async function save() {
    setSaving(true);
    setSaved(false);
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(s),
    });
    setSaving(false);
    if (res.ok) {
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2000);
    } else {
      alert("Save failed: " + (await res.text()));
    }
  }

  return (
    <div className="mx-auto max-w-2xl p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
          <p className="text-sm text-[var(--color-muted)] mt-1">
            Connect your publishing destinations.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {saved && (
            <span className="inline-flex items-center gap-1 text-xs text-[var(--color-success)]">
              <CheckCircle2 className="h-3.5 w-3.5" /> Saved
            </span>
          )}
          <Button onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save changes"}
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Your blog</CardTitle>
            <CardDescription>How you appear on your personal /blog page.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <Field
              label="Author name"
              value={s.blog_author_name ?? ""}
              onChange={(v) => patch("blog_author_name", v)}
              placeholder="Dish Pujara"
            />
            <Field
              label="Author bio"
              value={s.blog_author_bio ?? ""}
              onChange={(v) => patch("blog_author_bio", v)}
              placeholder="One sentence about you"
              textarea
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Medium</CardTitle>
            <CardDescription>
              Paste your integration token from{" "}
              <a
                href="https://medium.com/me/settings/security"
                target="_blank"
                rel="noreferrer"
                className="underline"
              >
                Medium → Settings → Security
              </a>
              . New tokens cannot be issued as of 2023, but existing tokens still work.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <Field
              label="Integration token"
              value={s.medium_token ?? ""}
              onChange={(v) => patch("medium_token", v)}
              placeholder="2ff42…"
              type="password"
            />
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Field
                  label="User ID"
                  value={s.medium_user_id ?? ""}
                  onChange={(v) => patch("medium_user_id", v)}
                  placeholder="auto-fetched"
                />
              </div>
              <Button variant="outline" size="md" onClick={fetchMediumUserId}>
                Fetch
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Substack</CardTitle>
            <CardDescription>
              In your Substack publication go to <strong>Settings → Publish → Set up email</strong>{" "}
              to get your unique post-by-email address. We send a styled email there using Resend.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <Field
              label="Substack post-by-email"
              value={s.substack_post_email ?? ""}
              onChange={(v) => patch("substack_post_email", v)}
              placeholder="post-abc123@substack.com"
            />
            <Field
              label="Resend sender (from)"
              value={s.resend_from_email ?? ""}
              onChange={(v) => patch("resend_from_email", v)}
              placeholder="you@yourdomain.com (must be verified in Resend)"
            />
            <p className="text-xs text-[var(--color-muted)]">
              Make sure <code className="bg-[var(--color-muted-bg)] px-1 rounded">RESEND_API_KEY</code>{" "}
              is set in your environment.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>LinkedIn</CardTitle>
            <CardDescription>
              No API needed. We format the post and copy it to your clipboard; you click
              &quot;Open LinkedIn&quot; and paste.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <Field
              label="LinkedIn handle (optional, for analytics labels)"
              value={s.linkedin_handle ?? ""}
              onChange={(v) => patch("linkedin_handle", v)}
              placeholder="dpujara"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Instagram (optional auto-publish)</CardTitle>
            <CardDescription>
              Carousel images are always generated for manual posting. To auto-publish, connect a
              Facebook Business app with an IG Business account and{" "}
              <code className="bg-[var(--color-muted-bg)] px-1 rounded text-xs">
                instagram_content_publish
              </code>{" "}
              permission.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <Field
              label="Instagram User ID"
              value={s.instagram_user_id ?? ""}
              onChange={(v) => patch("instagram_user_id", v)}
              placeholder="17841…"
            />
            <Field
              label="Long-lived access token"
              value={s.instagram_access_token ?? ""}
              onChange={(v) => patch("instagram_access_token", v)}
              placeholder="EAAB…"
              type="password"
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  type,
  textarea,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  textarea?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label>{label}</Label>
      {textarea ? (
        <Textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
        />
      ) : (
        <Input
          type={type ?? "text"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
        />
      )}
    </div>
  );
}
