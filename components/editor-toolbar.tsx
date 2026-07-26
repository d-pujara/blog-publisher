"use client";

import { type Editor } from "@tiptap/react";
import {
  Bold,
  Italic,
  Heading1,
  Heading2,
  Heading3,
  Link as LinkIcon,
  Image as ImageIcon,
  Pilcrow,
  ChevronDown,
  Sparkles,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface Props {
  editor: Editor;
  onAskAI?: () => void;
}

function ToolbarButton({
  active,
  onClick,
  title,
  children,
}: {
  active?: boolean;
  onClick: () => void;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      className={cn(
        "inline-flex h-8 w-8 items-center justify-center rounded-md text-[var(--color-muted)] transition-colors hover:bg-[var(--color-muted-bg)] hover:text-[var(--color-fg)]",
        active && "bg-[var(--color-muted-bg)] text-[var(--color-fg)]"
      )}
    >
      {children}
    </button>
  );
}

function Divider() {
  return <div className="mx-1 h-5 w-px bg-[var(--color-border)]" />;
}

function HeadingDropdown({ editor }: { editor: Editor }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement | null>(null);

  // Close on outside click
  useEffect(() => {
    if (!open) return;
    function onDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const active =
    editor.isActive("heading", { level: 1 }) ||
    editor.isActive("heading", { level: 2 }) ||
    editor.isActive("heading", { level: 3 });

  const currentLabel = editor.isActive("heading", { level: 1 })
    ? "H1"
    : editor.isActive("heading", { level: 2 })
      ? "H2"
      : editor.isActive("heading", { level: 3 })
        ? "H3"
        : "Text";

  function pick(level: 1 | 2 | 3 | null) {
    if (level === null) {
      editor.chain().focus().setParagraph().run();
    } else {
      editor.chain().focus().toggleHeading({ level }).run();
    }
    setOpen(false);
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        title="Text style"
        aria-label="Text style"
        aria-expanded={open}
        className={cn(
          "inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs text-[var(--color-muted)] transition-colors hover:bg-[var(--color-muted-bg)] hover:text-[var(--color-fg)]",
          active && "bg-[var(--color-muted-bg)] text-[var(--color-fg)]"
        )}
      >
        <span className="font-medium">{currentLabel}</span>
        <ChevronDown className="h-3 w-3" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute left-0 top-9 z-20 w-36 rounded-[var(--radius)] border border-[var(--color-border)] bg-[var(--color-surface)] p-1 shadow-lg"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => pick(null)}
            className={cn(
              "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-[var(--color-muted-bg)]",
              editor.isActive("paragraph") &&
                !active &&
                "bg-[var(--color-muted-bg)]"
            )}
          >
            <Pilcrow className="h-3.5 w-3.5 text-[var(--color-muted)]" />
            <span>Text</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => pick(1)}
            className={cn(
              "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-[var(--color-muted-bg)]",
              editor.isActive("heading", { level: 1 }) &&
                "bg-[var(--color-muted-bg)]"
            )}
          >
            <Heading1 className="h-3.5 w-3.5 text-[var(--color-muted)]" />
            <span>Heading 1</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => pick(2)}
            className={cn(
              "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-[var(--color-muted-bg)]",
              editor.isActive("heading", { level: 2 }) &&
                "bg-[var(--color-muted-bg)]"
            )}
          >
            <Heading2 className="h-3.5 w-3.5 text-[var(--color-muted)]" />
            <span>Heading 2</span>
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => pick(3)}
            className={cn(
              "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-[var(--color-muted-bg)]",
              editor.isActive("heading", { level: 3 }) &&
                "bg-[var(--color-muted-bg)]"
            )}
          >
            <Heading3 className="h-3.5 w-3.5 text-[var(--color-muted)]" />
            <span>Heading 3</span>
          </button>
        </div>
      )}
    </div>
  );
}

export function EditorToolbar({ editor, onAskAI }: Props) {
  const setLink = () => {
    const previous = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("URL", previous ?? "https://");
    if (url === null) return;
    if (url === "") {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  };

  const addImage = () => {
    const url = window.prompt("Image URL");
    if (url) editor.chain().focus().setImage({ src: url }).run();
  };

  return (
    <div className="sticky top-0 z-10 flex flex-wrap items-center gap-0.5 rounded-[var(--radius)] border border-[var(--color-border)] bg-[var(--color-surface)] p-1.5 shadow-sm backdrop-blur">
      <HeadingDropdown editor={editor} />
      <Divider />
      <ToolbarButton
        title="Bold"
        active={editor.isActive("bold")}
        onClick={() => editor.chain().focus().toggleBold().run()}
      >
        <Bold className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton
        title="Italic"
        active={editor.isActive("italic")}
        onClick={() => editor.chain().focus().toggleItalic().run()}
      >
        <Italic className="h-4 w-4" />
      </ToolbarButton>
      <Divider />
      <ToolbarButton title="Link" active={editor.isActive("link")} onClick={setLink}>
        <LinkIcon className="h-4 w-4" />
      </ToolbarButton>
      <ToolbarButton title="Image" onClick={addImage}>
        <ImageIcon className="h-4 w-4" />
      </ToolbarButton>
      {onAskAI && (
        <>
          <Divider />
          <button
            type="button"
            onClick={onAskAI}
            title="Ask AI (⌘K)"
            aria-label="Ask AI"
            className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-2 h-8 text-xs text-[var(--color-fg)] hover:bg-[var(--color-muted-bg)] transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Ask AI</span>
            <kbd className="ml-1 text-[10px] text-[var(--color-muted)]">⌘K</kbd>
          </button>
        </>
      )}
    </div>
  );
}
