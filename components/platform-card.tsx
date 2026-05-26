"use client";

import { useState } from "react";
import {
  Globe,
  Send,
  Mail,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ExternalLink,
  Copy,
  Download,
} from "lucide-react";
import { LinkedInIcon, InstagramIcon } from "./brand-icons";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import type { Platform, Publication } from "@/lib/supabase/types";
import { PLATFORMS } from "@/lib/platforms";
import { cn } from "@/lib/utils";

const ICONS: Record<Platform, React.ComponentType<{ className?: string }>> = {
  blog: Globe,
  medium: Send,
  substack: Mail,
  linkedin: LinkedInIcon,
  instagram: InstagramIcon,
};

interface Props {
  platform: Platform;
  postId: string;
  publication?: Publication;
  configured: boolean;
  onComplete: () => void;
}

export function PlatformCard({ platform, postId, publication, configured, onComplete }: Props) {
  const meta = PLATFORMS[platform];
  const Icon = ICONS[platform];
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [linkedinDraft, setLinkedinDraft] = useState<{ text: string; composerUrl: string } | null>(null);

  async function publish() {
    setBusy(true);
    setError(null);
    setLinkedinDraft(null);
    try {
      const res = await fetch(`/api/publish/${platform}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error ?? "Publish failed");
      }

      if (platform === "linkedin" && json.text && json.composerUrl) {
        setLinkedinDraft({ text: json.text, composerUrl: json.composerUrl });
        await navigator.clipboard.writeText(json.text);
      } else if (platform === "instagram" && json.downloadUrl) {
        window.open(json.downloadUrl, "_blank");
      } else if (json.url) {
        window.open(json.url, "_blank");
      }
      onComplete();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unknown error");
    } finally {
      setBusy(false);
    }
  }

  const status = publication?.status;
  const isDone = status === "published" || status === "sent" || status === "manual";

  return (
    <div className="rounded-[var(--radius)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="rounded-md bg-[var(--color-muted-bg)] p-2">
            <Icon className="h-5 w-5 text-[var(--color-fg)]" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-medium text-sm">{meta.name}</h3>
              {status && (
                <Badge tone={statusTone(status)}>{statusLabel(status)}</Badge>
              )}
              {!configured && (
                <Badge tone="warning">Setup needed</Badge>
              )}
            </div>
            <p className="text-xs text-[var(--color-muted)] mt-0.5">{meta.description}</p>
          </div>
        </div>
        <Button
          size="sm"
          variant={isDone ? "outline" : "primary"}
          disabled={busy || !configured}
          onClick={publish}
        >
          {busy ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Sending
            </>
          ) : isDone ? (
            <>
              <CheckCircle2 className="h-3.5 w-3.5" />
              Re-publish
            </>
          ) : (
            <>
              {publishLabel(platform)}
            </>
          )}
        </Button>
      </div>

      {error && (
        <div className="mt-3 flex items-start gap-2 rounded-md bg-[var(--color-danger)]/5 p-2.5 text-xs text-[var(--color-danger)]">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {linkedinDraft && (
        <div className="mt-3 rounded-md bg-[var(--color-muted-bg)] p-3">
          <p className="text-xs text-[var(--color-muted)] mb-2">
            ✓ Formatted text copied to your clipboard. Open the composer and paste.
          </p>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => navigator.clipboard.writeText(linkedinDraft.text)}
            >
              <Copy className="h-3.5 w-3.5" /> Copy again
            </Button>
            <Button
              size="sm"
              onClick={() => window.open(linkedinDraft.composerUrl, "_blank")}
            >
              <ExternalLink className="h-3.5 w-3.5" /> Open LinkedIn
            </Button>
          </div>
        </div>
      )}

      {publication?.external_url && (
        <a
          href={publication.external_url}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex items-center gap-1 text-xs text-[var(--color-muted)] hover:text-[var(--color-fg)]"
        >
          <ExternalLink className="h-3 w-3" /> View on {meta.name}
        </a>
      )}
    </div>
  );
}

function publishLabel(p: Platform) {
  switch (p) {
    case "blog":
      return (<><Send className="h-3.5 w-3.5" /> Publish</>);
    case "medium":
      return (<><Send className="h-3.5 w-3.5" /> Send to Medium</>);
    case "substack":
      return (<><Mail className="h-3.5 w-3.5" /> Email to Substack</>);
    case "linkedin":
      return (<><Copy className="h-3.5 w-3.5" /> Prepare LinkedIn</>);
    case "instagram":
      return (<><Download className="h-3.5 w-3.5" /> Build carousel</>);
  }
}

function statusTone(s: string) {
  switch (s) {
    case "published":
      return "success" as const;
    case "sent":
      return "info" as const;
    case "manual":
      return "neutral" as const;
    case "failed":
      return "danger" as const;
    default:
      return "neutral" as const;
  }
}

function statusLabel(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
