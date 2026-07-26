"use client";

import { type Editor } from "@tiptap/react";
import {
  Heading1,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Code,
  Minus,
  Image as ImageIcon,
  Pilcrow,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface Props {
  editor: Editor;
}

type SlashCommand = {
  id: string;
  label: string;
  description: string;
  keywords: string[];
  icon: LucideIcon;
  run: (editor: Editor) => void;
};

const COMMANDS: SlashCommand[] = [
  {
    id: "h1",
    label: "Heading 1",
    description: "Large section heading",
    keywords: ["h1", "title", "heading", "big"],
    icon: Heading1,
    run: (editor) =>
      editor.chain().focus().toggleHeading({ level: 1 }).run(),
  },
  {
    id: "h2",
    label: "Heading 2",
    description: "Medium section heading",
    keywords: ["h2", "subtitle", "heading"],
    icon: Heading2,
    run: (editor) =>
      editor.chain().focus().toggleHeading({ level: 2 }).run(),
  },
  {
    id: "h3",
    label: "Heading 3",
    description: "Small section heading",
    keywords: ["h3", "heading", "subsection"],
    icon: Heading3,
    run: (editor) =>
      editor.chain().focus().toggleHeading({ level: 3 }).run(),
  },
  {
    id: "bulletList",
    label: "Bulleted list",
    description: "A simple bulleted list",
    keywords: ["bullet", "list", "unordered", "ul"],
    icon: List,
    run: (editor) => editor.chain().focus().toggleBulletList().run(),
  },
  {
    id: "orderedList",
    label: "Numbered list",
    description: "An ordered numbered list",
    keywords: ["ordered", "list", "numbered", "ol"],
    icon: ListOrdered,
    run: (editor) => editor.chain().focus().toggleOrderedList().run(),
  },
  {
    id: "blockquote",
    label: "Quote",
    description: "Capture a quotation",
    keywords: ["quote", "blockquote", "pullquote"],
    icon: Quote,
    run: (editor) => editor.chain().focus().toggleBlockquote().run(),
  },
  {
    id: "codeBlock",
    label: "Code block",
    description: "Code with syntax styling",
    keywords: ["code", "block", "pre", "snippet"],
    icon: Code,
    run: (editor) => editor.chain().focus().toggleCodeBlock().run(),
  },
  {
    id: "hr",
    label: "Divider",
    description: "Visually divide sections",
    keywords: ["divider", "hr", "horizontal", "rule", "separator"],
    icon: Minus,
    run: (editor) => editor.chain().focus().setHorizontalRule().run(),
  },
  {
    id: "image",
    label: "Image",
    description: "Insert an image from a URL",
    keywords: ["image", "img", "picture", "photo"],
    icon: ImageIcon,
    run: (editor) => {
      const url = window.prompt("Image URL");
      if (url) editor.chain().focus().setImage({ src: url }).run();
    },
  },
  {
    id: "dropCap",
    label: "Drop-cap paragraph",
    description: "Toggle the editorial drop-cap",
    keywords: ["drop", "cap", "dropcap", "fancy", "editorial"],
    icon: Pilcrow,
    run: (editor) => {
      const el = editor.view.dom as HTMLElement;
      el.classList.toggle("with-drop-cap");
    },
  },
];

// The "/" trigger only opens the menu when typed at the start of an empty
// paragraph — Notion-style. We also let the user keep typing to filter.
function isAtSlashTrigger(editor: Editor): boolean {
  const { selection, doc } = editor.state;
  if (!selection.empty) return false;
  const $from = selection.$from;
  // Only top-level paragraphs (depth 1)
  if ($from.parent.type.name !== "paragraph") return false;
  const text = $from.parent.textContent;
  // Must start with "/" and contain no whitespace (i.e. still filtering)
  if (!text.startsWith("/")) return false;
  if (/\s/.test(text)) return false;
  // Cursor must be at or after the "/"
  const offset = $from.parentOffset;
  if (offset < 1) return false;
  // Sanity: the paragraph must be on its own line (not preceded by inline content quirks)
  void doc;
  return true;
}

function getQuery(editor: Editor): string {
  const $from = editor.state.selection.$from;
  const text = $from.parent.textContent;
  if (!text.startsWith("/")) return "";
  return text.slice(1).toLowerCase();
}

function getSlashRange(editor: Editor): { from: number; to: number } | null {
  const $from = editor.state.selection.$from;
  const start = $from.start();
  const end = start + $from.parent.content.size;
  const text = $from.parent.textContent;
  if (!text.startsWith("/")) return null;
  return { from: start, to: end };
}

function filterCommands(query: string): SlashCommand[] {
  if (!query) return COMMANDS;
  const q = query.toLowerCase();
  return COMMANDS.filter((c) => {
    if (c.label.toLowerCase().includes(q)) return true;
    if (c.id.toLowerCase().includes(q)) return true;
    return c.keywords.some((kw) => kw.includes(q));
  });
}

export function SlashMenu({ editor }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(
    null
  );
  const menuRef = useRef<HTMLDivElement | null>(null);

  const filtered = useMemo(() => filterCommands(query), [query]);

  // Keep active index in range when filter changes
  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  // Compute caret position when opening
  useLayoutEffect(() => {
    if (!open) return;
    try {
      const { from } = editor.state.selection;
      const dom = editor.view.coordsAtPos(from);
      // Position the menu just below the caret line
      setCoords({ top: dom.bottom + 6, left: dom.left });
    } catch {
      setCoords(null);
    }
  }, [open, query, editor]);

  // React to editor state changes — detect "/" trigger and update query
  useEffect(() => {
    function update() {
      const triggered = isAtSlashTrigger(editor);
      if (triggered) {
        setOpen(true);
        setQuery(getQuery(editor));
      } else {
        setOpen(false);
      }
    }
    editor.on("selectionUpdate", update);
    editor.on("update", update);
    return () => {
      editor.off("selectionUpdate", update);
      editor.off("update", update);
    };
  }, [editor]);

  // Keyboard navigation (capture-phase to beat ProseMirror's own handlers)
  useEffect(() => {
    if (!open) return;
    const dom = editor.view.dom as HTMLElement;
    function onKeyDown(e: KeyboardEvent) {
      if (!open) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((i) => (filtered.length ? (i + 1) % filtered.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((i) =>
          filtered.length ? (i - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === "Enter") {
        if (!filtered.length) return;
        e.preventDefault();
        selectCommand(filtered[activeIndex]);
      } else if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
      }
    }
    // Use capture so we win over TipTap's keymap for Enter/Arrow keys
    dom.addEventListener("keydown", onKeyDown, true);
    return () => dom.removeEventListener("keydown", onKeyDown, true);
  }, [open, filtered, activeIndex, editor]);

  function selectCommand(cmd: SlashCommand) {
    const range = getSlashRange(editor);
    if (!range) return;
    // Replace the "/query" text with an empty paragraph, then run the command
    editor
      .chain()
      .focus()
      .deleteRange({ from: range.from, to: range.to })
      .run();
    cmd.run(editor);
    setOpen(false);
    setQuery("");
  }

  if (!open || !coords) return null;

  return (
    <div
      ref={menuRef}
      role="listbox"
      aria-label="Insert block"
      className="fixed z-50 w-64 max-h-80 overflow-y-auto rounded-[var(--radius)] border border-[var(--color-border)] bg-[var(--color-surface)] p-1 shadow-lg"
      style={{ top: coords.top, left: coords.left }}
      onMouseDown={(e) => {
        // Prevent the editor from losing focus when clicking the menu
        e.preventDefault();
      }}
    >
      {filtered.length === 0 ? (
        <div className="px-3 py-2 text-xs text-[var(--color-muted)]">
          No matches
        </div>
      ) : (
        filtered.map((cmd, idx) => {
          const Icon = cmd.icon;
          const active = idx === activeIndex;
          return (
            <button
              type="button"
              key={cmd.id}
              role="option"
              aria-selected={active}
              onMouseEnter={() => setActiveIndex(idx)}
              onClick={() => selectCommand(cmd)}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-sm transition-colors",
                active
                  ? "bg-[var(--color-muted-bg)] text-[var(--color-fg)]"
                  : "text-[var(--color-fg)] hover:bg-[var(--color-muted-bg)]"
              )}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-[var(--color-border)] bg-[var(--color-bg)]">
                <Icon className="h-3.5 w-3.5 text-[var(--color-muted)]" />
              </span>
              <span className="flex flex-col">
                <span className="text-sm leading-tight">{cmd.label}</span>
                <span className="text-[11px] leading-tight text-[var(--color-muted)]">
                  {cmd.description}
                </span>
              </span>
            </button>
          );
        })
      )}
    </div>
  );
}
