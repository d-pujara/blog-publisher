"use client";

import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import Typography from "@tiptap/extension-typography";
import { useEffect } from "react";
import { EditorToolbar } from "./editor-toolbar";

interface Props {
  content: string;
  onChange: (html: string) => void;
  placeholder?: string;
}

export function Editor({ content, onChange, placeholder }: Props) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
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

  // Sync external content updates (e.g., on load)
  useEffect(() => {
    if (editor && content !== editor.getHTML()) {
      editor.commands.setContent(content, { emitUpdate: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content, editor]);

  if (!editor) return null;
  return (
    <div className="flex flex-col gap-3">
      <EditorToolbar editor={editor} />
      <EditorContent editor={editor} />
    </div>
  );
}
