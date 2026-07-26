"use client";

import { Loader2, Rocket } from "lucide-react";
import type { Platform } from "@/lib/supabase/types";
import { Button } from "./ui/button";

export interface LaunchpadPlatform {
  id: Platform;
  selected: boolean;
  label: string;
}

interface Props {
  postTitle: string;
  platforms: LaunchpadPlatform[];
  onToggle: (id: Platform, selected: boolean) => void;
  onLaunchAll: () => void;
  launching: boolean;
  progress?: { done: number; total: number };
}

export function DistributeLaunchpad({
  postTitle,
  platforms,
  onToggle,
  onLaunchAll,
  launching,
  progress,
}: Props) {
  const selectedCount = platforms.filter((p) => p.selected).length;
  const canLaunch = selectedCount > 0 && !launching;

  return (
    <div className="rounded-[var(--radius)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-sm p-6 lg:p-8 mb-8">
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
        <div className="flex-1 min-w-0">
          <p className="text-xs uppercase tracking-wider text-[var(--color-muted)] mb-2">
            Distribute
          </p>
          <h1
            className="font-serif text-3xl leading-tight text-[var(--color-fg)] truncate"
            title={postTitle}
          >
            {postTitle}
          </h1>
          <p className="text-sm text-[var(--color-muted)] mt-3">
            Pick the platforms, review the AI-generated caption for each, then launch in one click.
          </p>
        </div>

        <div className="shrink-0 flex flex-col items-stretch lg:items-end gap-3">
          <Button
            size="lg"
            variant="primary"
            disabled={!canLaunch}
            onClick={onLaunchAll}
            className="min-w-[14rem]"
          >
            {launching ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {progress
                  ? `Launching ${progress.done}/${progress.total}`
                  : "Launching..."}
              </>
            ) : (
              <>
                <Rocket className="h-4 w-4" />
                {selectedCount > 0
                  ? `Launch to ${selectedCount} platform${selectedCount === 1 ? "" : "s"}`
                  : "Select platforms"}
              </>
            )}
          </Button>

          {launching && progress && (
            <div
              className="h-1.5 w-full lg:w-56 rounded-full bg-[var(--color-muted-bg)] overflow-hidden"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={progress.total}
              aria-valuenow={progress.done}
            >
              <div
                className="h-full bg-[var(--color-accent)] transition-all duration-300"
                style={{
                  width: `${Math.round((progress.done / Math.max(progress.total, 1)) * 100)}%`,
                }}
              />
            </div>
          )}
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {platforms.map((p) => (
          <PlatformChip
            key={p.id}
            platform={p}
            disabled={launching}
            onToggle={(selected) => onToggle(p.id, selected)}
          />
        ))}
      </div>
    </div>
  );
}

function PlatformChip({
  platform,
  disabled,
  onToggle,
}: {
  platform: LaunchpadPlatform;
  disabled: boolean;
  onToggle: (selected: boolean) => void;
}) {
  const checked = platform.selected;
  return (
    <label
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm cursor-pointer transition-colors select-none border ${
        checked
          ? "bg-[var(--color-accent)]/10 border-[var(--color-accent)]/40 text-[var(--color-fg)]"
          : "bg-[var(--color-surface)] border-[var(--color-border)] text-[var(--color-muted)] hover:text-[var(--color-fg)]"
      } ${disabled ? "opacity-50 cursor-not-allowed" : ""}`}
    >
      <input
        type="checkbox"
        className="h-3.5 w-3.5 accent-[var(--color-accent)]"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onToggle(e.target.checked)}
      />
      <span className="font-medium">{platform.label}</span>
    </label>
  );
}
