"use client";

import { useState } from "react";
import { NodeViewWrapper, type NodeViewProps } from "@tiptap/react";
import { Pencil } from "lucide-react";

export function YoutubeNodeView({ node, updateAttributes }: NodeViewProps) {
  const [editing, setEditing] = useState(false);
  const videoId = (node.attrs.videoId as string | null) ?? "";
  const start = (node.attrs.start as number | null) ?? null;
  const end = (node.attrs.end as number | null) ?? null;
  const title = (node.attrs.title as string | null) ?? "YouTube video";

  const params = new URLSearchParams({ rel: "0" });
  if (start != null) params.set("start", String(start));
  if (end != null) params.set("end", String(end));
  const src = `https://www.youtube.com/embed/${encodeURIComponent(videoId)}?${params.toString()}`;

  return (
    <NodeViewWrapper className="youtube-embed-wrapper my-4 relative group">
      <div className="relative w-full overflow-hidden rounded-lg" style={{ paddingBottom: "56.25%" }}>
        <iframe
          src={src}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          className="absolute inset-0 h-full w-full border-0"
        />
      </div>
      <button
        type="button"
        onClick={() => setEditing((v) => !v)}
        className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-md bg-[var(--color-surface)]/95 px-2 py-1 text-xs opacity-0 group-hover:opacity-100 transition-opacity border border-[var(--color-border)] shadow-sm"
        contentEditable={false}
      >
        <Pencil className="h-3 w-3" /> Edit times
      </button>
      {editing && (
        <div
          contentEditable={false}
          className="absolute top-12 right-2 z-10 flex flex-col gap-2 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-xs shadow-lg"
        >
          <label className="flex items-center gap-2">
            <span className="w-12 text-[var(--color-muted)]">Start</span>
            <input
              type="number"
              min={0}
              defaultValue={start ?? ""}
              placeholder="seconds"
              onBlur={(e) => {
                const v = e.target.value === "" ? null : Math.max(0, parseInt(e.target.value, 10) || 0);
                updateAttributes({ start: v });
              }}
              className="w-20 rounded border border-[var(--color-border)] bg-[var(--color-bg)] px-2 py-1"
            />
          </label>
          <label className="flex items-center gap-2">
            <span className="w-12 text-[var(--color-muted)]">End</span>
            <input
              type="number"
              min={0}
              defaultValue={end ?? ""}
              placeholder="seconds"
              onBlur={(e) => {
                const v = e.target.value === "" ? null : Math.max(0, parseInt(e.target.value, 10) || 0);
                updateAttributes({ end: v });
              }}
              className="w-20 rounded border border-[var(--color-border)] bg-[var(--color-bg)] px-2 py-1"
            />
          </label>
        </div>
      )}
    </NodeViewWrapper>
  );
}
