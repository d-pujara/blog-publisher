"use client";

import { type Editor } from "@tiptap/react";
import { BubbleMenu as TiptapBubbleMenu } from "@tiptap/react/menus";
import { Bold, Italic, Link as LinkIcon, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  editor: Editor;
  onAskAI?: () => void;
}

function BubbleButton({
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
      title={title}
      aria-label={title}
      // Prevent the editor losing its selection on mousedown
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn(
        "inline-flex h-7 w-7 items-center justify-center rounded-full text-[var(--color-muted)] transition-colors hover:bg-[var(--color-muted-bg)] hover:text-[var(--color-fg)]",
        active && "bg-[var(--color-muted-bg)] text-[var(--color-fg)]"
      )}
    >
      {children}
    </button>
  );
}

export function BubbleMenu({ editor, onAskAI }: Props) {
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

  return (
    <TiptapBubbleMenu
      editor={editor}
      // Only show when there's a non-empty text selection
      shouldShow={({ editor, from, to }) => {
        if (from === to) return false;
        // Hide inside code blocks (Bold/Italic/Link don't make sense there)
        if (editor.isActive("codeBlock")) return false;
        return true;
      }}
      options={{
        placement: "top",
        offset: 8,
      }}
      className="flex items-center gap-0.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-1 py-1 shadow-lg animate-in fade-in"
    >
      <BubbleButton
        title="Bold"
        active={editor.isActive("bold")}
        onClick={() => editor.chain().focus().toggleBold().run()}
      >
        <Bold className="h-3.5 w-3.5" />
      </BubbleButton>
      <BubbleButton
        title="Italic"
        active={editor.isActive("italic")}
        onClick={() => editor.chain().focus().toggleItalic().run()}
      >
        <Italic className="h-3.5 w-3.5" />
      </BubbleButton>
      <BubbleButton
        title="Link"
        active={editor.isActive("link")}
        onClick={setLink}
      >
        <LinkIcon className="h-3.5 w-3.5" />
      </BubbleButton>
      {onAskAI && (
        <>
          <div className="mx-1 h-4 w-px bg-[var(--color-border)]" />
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={onAskAI}
            title="Ask AI"
            aria-label="Ask AI"
            className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs text-[var(--color-fg)] hover:bg-[var(--color-muted-bg)] transition-colors"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Ask AI</span>
          </button>
        </>
      )}
    </TiptapBubbleMenu>
  );
}
