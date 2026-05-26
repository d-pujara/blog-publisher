"use client";

import type { Slide } from "@/lib/formatters/html-to-instagram";

interface Props {
  slides: Slide[];
  baseOgUrl: string; // e.g., /api/og/instagram/abc123
}

export function InstagramPreview({ slides, baseOgUrl }: Props) {
  return (
    <div className="flex gap-3 overflow-x-auto pb-2">
      {slides.map((slide) => (
        <div
          key={slide.index}
          className="shrink-0 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]"
          style={{ width: 216 }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`${baseOgUrl}/${slide.index}`}
            alt={`Slide ${slide.index + 1}`}
            width={216}
            height={270}
            className="rounded-lg"
            loading="lazy"
          />
          <div className="px-2 py-1.5 text-[10px] text-[var(--color-muted)]">
            Slide {slide.index + 1} / {slides.length}
          </div>
        </div>
      ))}
    </div>
  );
}
