import { Node, mergeAttributes } from "@tiptap/core";
import { ReactNodeViewRenderer } from "@tiptap/react";
import { YoutubeNodeView } from "./youtube-view";

export interface ParsedYouTube {
  videoId: string;
  start?: number;
  end?: number;
}

/**
 * Parse a YouTube URL into its videoId + optional start/end.
 * Accepts the common variants:
 *   - https://www.youtube.com/watch?v=ID
 *   - https://www.youtube.com/watch?v=ID&t=120
 *   - https://www.youtube.com/watch?v=ID&start=120&end=180
 *   - https://youtu.be/ID
 *   - https://youtu.be/ID?t=2m30s
 *   - https://www.youtube.com/embed/ID
 *   - https://www.youtube.com/shorts/ID
 */
export function parseYouTubeUrl(input: string): ParsedYouTube | null {
  if (!input) return null;
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }

  const host = url.hostname.replace(/^www\./, "");
  let videoId: string | null = null;

  if (host === "youtu.be") {
    videoId = url.pathname.split("/").filter(Boolean)[0] ?? null;
  } else if (host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com") {
    if (url.pathname === "/watch") {
      videoId = url.searchParams.get("v");
    } else if (url.pathname.startsWith("/embed/")) {
      videoId = url.pathname.slice("/embed/".length).split("/")[0];
    } else if (url.pathname.startsWith("/shorts/")) {
      videoId = url.pathname.slice("/shorts/".length).split("/")[0];
    } else if (url.pathname.startsWith("/v/")) {
      videoId = url.pathname.slice("/v/".length).split("/")[0];
    }
  } else {
    return null;
  }

  if (!videoId || !/^[A-Za-z0-9_-]{6,15}$/.test(videoId)) {
    return null;
  }

  const start =
    parseTimeParam(url.searchParams.get("start")) ??
    parseTimeParam(url.searchParams.get("t"));
  const end = parseTimeParam(url.searchParams.get("end"));

  return {
    videoId,
    ...(start !== undefined ? { start } : {}),
    ...(end !== undefined ? { end } : {}),
  };
}

// "120" -> 120, "2m30s" -> 150, "1h2m3s" -> 3723, "" -> undefined.
function parseTimeParam(value: string | null): number | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (/^\d+$/.test(trimmed)) {
    const n = parseInt(trimmed, 10);
    return Number.isFinite(n) && n >= 0 ? n : undefined;
  }
  const m = trimmed.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/i);
  if (!m) return undefined;
  const h = m[1] ? parseInt(m[1], 10) : 0;
  const min = m[2] ? parseInt(m[2], 10) : 0;
  const s = m[3] ? parseInt(m[3], 10) : 0;
  const total = h * 3600 + min * 60 + s;
  return total > 0 ? total : undefined;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    youtube: {
      /** Insert a YouTube embed block. */
      insertYoutube: (attrs: {
        videoId: string;
        start?: number;
        end?: number;
        title?: string;
      }) => ReturnType;
    };
  }
}

export const Youtube = Node.create({
  name: "youtube",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      videoId: {
        default: null as string | null,
        parseHTML: (el) =>
          (el as HTMLElement).getAttribute("data-video-id") ||
          (el as HTMLElement).getAttribute("data-youtube") ||
          null,
        renderHTML: (attrs) => ({
          "data-video-id": attrs.videoId,
          "data-youtube": attrs.videoId,
        }),
      },
      start: {
        default: null as number | null,
        parseHTML: (el) => {
          const v = (el as HTMLElement).getAttribute("data-start");
          if (!v) return null;
          const n = parseInt(v, 10);
          return Number.isFinite(n) ? n : null;
        },
        renderHTML: (attrs) =>
          attrs.start != null ? { "data-start": String(attrs.start) } : {},
      },
      end: {
        default: null as number | null,
        parseHTML: (el) => {
          const v = (el as HTMLElement).getAttribute("data-end");
          if (!v) return null;
          const n = parseInt(v, 10);
          return Number.isFinite(n) ? n : null;
        },
        renderHTML: (attrs) =>
          attrs.end != null ? { "data-end": String(attrs.end) } : {},
      },
      title: {
        default: null as string | null,
        parseHTML: (el) => (el as HTMLElement).getAttribute("data-title"),
        renderHTML: (attrs) =>
          attrs.title ? { "data-title": String(attrs.title) } : {},
      },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-youtube]" }];
  },

  renderHTML({ HTMLAttributes, node }) {
    const videoId = (node.attrs.videoId as string | null) ?? "";
    const start = node.attrs.start as number | null;
    const end = node.attrs.end as number | null;
    const title = (node.attrs.title as string | null) ?? "YouTube video";

    const params = new URLSearchParams({ rel: "0" });
    if (start != null) params.set("start", String(start));
    if (end != null) params.set("end", String(end));
    const src = `https://www.youtube.com/embed/${encodeURIComponent(videoId)}?${params.toString()}`;

    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-youtube": videoId,
        class: "youtube-embed",
      }),
      [
        "div",
        {
          class: "youtube-embed-frame",
          style:
            "position:relative;width:100%;padding-bottom:56.25%;height:0;overflow:hidden;border-radius:8px;",
        },
        [
          "iframe",
          {
            src,
            title,
            frameborder: "0",
            allow:
              "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share",
            allowfullscreen: "true",
            referrerpolicy: "strict-origin-when-cross-origin",
            style: "position:absolute;inset:0;width:100%;height:100%;border:0;",
          },
        ],
      ],
    ];
  },

  addCommands() {
    return {
      insertYoutube:
        (attrs) =>
        ({ chain }) => {
          if (!attrs.videoId) return false;
          return chain()
            .insertContent({
              type: this.name,
              attrs: {
                videoId: attrs.videoId,
                start: attrs.start ?? null,
                end: attrs.end ?? null,
                title: attrs.title ?? null,
              },
            })
            .run();
        },
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(YoutubeNodeView);
  },
});

export default Youtube;
