import TurndownService from "turndown";

let cached: TurndownService | null = null;

function service(): TurndownService {
  if (cached) return cached;
  const td = new TurndownService({
    headingStyle: "atx",
    codeBlockStyle: "fenced",
    bulletListMarker: "-",
    emDelimiter: "_",
  });
  td.addRule("strikethrough", {
    filter: ["s", "del"],
    replacement: (content) => `~~${content}~~`,
  });
  td.addRule("figure", {
    filter: "figure",
    replacement: (_content, node) => {
      const el = node as HTMLElement;
      const img = el.querySelector("img");
      const cap = el.querySelector("figcaption");
      if (!img) return "";
      const alt = img.getAttribute("alt") || cap?.textContent || "";
      const src = img.getAttribute("src") || "";
      return `\n\n![${alt}](${src})${cap ? `\n*${cap.textContent}*` : ""}\n\n`;
    },
  });
  cached = td;
  return td;
}

export function htmlToMarkdown(html: string): string {
  return service().turndown(html);
}
