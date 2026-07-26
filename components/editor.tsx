"use client";

import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import Typography from "@tiptap/extension-typography";
import { useEffect, useRef, useState } from "react";
import { EditorToolbar } from "./editor-toolbar";
import { AIPanel } from "./ai-panel";
import { SlashMenu } from "./slash-menu";
import { BubbleMenu } from "./bubble-menu";

interface Props {
  content: string;
  onChange: (html: string) => void;
  placeholder?: string;
  postId?: string;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// Convert plain text from the AI into block-level HTML (paragraphs split on \n\n).
function aiTextToHtml(text: string): string {
  return text
    .trim()
    .split(/\n{2,}/)
    .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br/>")}</p>`)
    .join("");
}

export function Editor({ content, onChange, placeholder, postId }: Props) {
  const [aiOpen, setAiOpen] = useState(false);
  const [aiText, setAiText] = useState("");
  const aiRangeRef = useRef<{ from: number; to: number } | null>(null);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] }, link: false }),
      Image,
      Link.configure({ openOnClick: false, HTMLAttributes: { rel: "noopener" } }),
      Typography,
      Placeholder.configure({ placeholder: placeholder ?? "Start writing…" }),
    ],
    content,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: "ProseMirror prose-editor",
      },
    },
    onUpdate({ editor }) {
      onChange(editor.getHTML());
    },
  });

  useEffect(() => {
    if (editor && content !== editor.getHTML()) {
      editor.commands.setContent(content, { emitUpdate: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content, editor]);

  // Cmd/Ctrl + K → AI panel
  useEffect(() => {
    if (!editor) return;
    const handler = (e: KeyboardEvent) => {
      const cmd = e.metaKey || e.ctrlKey;
      if (cmd && e.key.toLowerCase() === "k") {
        const { from, to } = editor.state.selection;
        if (from === to) return; // no selection
        e.preventDefault();
        const text = editor.state.doc.textBetween(from, to, "\n\n");
        aiRangeRef.current = { from, to };
        setAiText(text);
        setAiOpen(true);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [editor]);

  function openAiFromButton() {
    if (!editor) return;
    const { from, to } = editor.state.selection;
    let rangeFrom = from;
    let rangeTo = to;
    let text = "";

    if (from === to) {
      // No selection — grab the current block
      const $from = editor.state.selection.$from;
      rangeFrom = $from.start();
      rangeTo = $from.end();
      text = editor.state.doc.textBetween(rangeFrom, rangeTo, "\n\n").trim();
    } else {
      text = editor.state.doc.textBetween(from, to, "\n\n");
    }

    if (!text) {
      // Fall back to the entire document so the button never silently fails.
      const docSize = editor.state.doc.content.size;
      rangeFrom = 0;
      rangeTo = docSize;
      text = editor.state.doc.textBetween(0, docSize, "\n\n").trim();
      if (!text) {
        text = "[empty document — describe what you want me to write below]";
      }
    }

    aiRangeRef.current = { from: rangeFrom, to: rangeTo };
    setAiText(text);
    setAiOpen(true);
  }

  function applyAi(text: string) {
    if (!editor || !aiRangeRef.current) return;
    const { from, to } = aiRangeRef.current;
    const html = aiTextToHtml(text);
    editor
      .chain()
      .focus()
      .insertContentAt({ from, to }, html)
      .run();
  }

  if (!editor) return null;
  return (
    <div className="flex flex-col gap-3">
      <EditorToolbar editor={editor} onAskAI={openAiFromButton} />
      <EditorContent editor={editor} />
      <SlashMenu editor={editor} />
      <BubbleMenu editor={editor} onAskAI={openAiFromButton} />
      <AIPanel
        open={aiOpen}
        selectedText={aiText}
        postId={postId}
        onClose={() => setAiOpen(false)}
        onApply={applyAi}
      />
    </div>
  );
}
