"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Sparkles, Send, X } from "lucide-react";
import { Button } from "./ui/button";
import { Textarea } from "./ui/textarea";
import { ACTIONS, type AIAction } from "@/lib/ai/actions";

interface Props {
  open: boolean;
  selectedText: string;
  postId?: string;
  onClose: () => void;
  onApply: (text: string) => void;
}

export function AIPanel({ open, selectedText, postId, onClose, onApply }: Props) {
  const [custom, setCustom] = useState("");
  const [output, setOutput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (open) {
      setOutput("");
      setError(null);
      setCustom("");
    }
    return () => {
      abortRef.current?.abort();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onClose]);

  async function run(chosenAction: AIAction, customPrompt?: string) {
    setOutput("");
    setError(null);
    setStreaming(true);
    abortRef.current = new AbortController();

    try {
      const res = await fetch("/api/ai/rewrite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: chosenAction,
          text: selectedText,
          customPrompt,
          postId,
        }),
        signal: abortRef.current.signal,
      });
      if (!res.ok || !res.body) {
        throw new Error((await res.text()) || "Request failed");
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        setOutput((prev) => prev + decoder.decode(value, { stream: true }));
      }
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
      setError((e as Error).message);
    } finally {
      setStreaming(false);
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 backdrop-blur-sm p-6 pt-[10vh]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-[var(--radius)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b border-[var(--color-border)] px-4 py-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[var(--color-muted)]" />
            <span className="text-sm font-medium">AI assist</span>
            <kbd className="ml-1 rounded border border-[var(--color-border)] bg-[var(--color-muted-bg)] px-1.5 py-0.5 text-[10px] text-[var(--color-muted)]">
              ⌘K
            </kbd>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="text-[var(--color-muted)] hover:text-[var(--color-fg)]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {!output && !streaming ? (
          <div className="p-4">
            <div className="mb-3 max-h-32 overflow-y-auto rounded-md bg-[var(--color-muted-bg)] p-3 text-xs text-[var(--color-muted)]">
              <p className="whitespace-pre-wrap">
                {selectedText.length > 400
                  ? selectedText.slice(0, 400) + "…"
                  : selectedText}
              </p>
            </div>

            <div className="space-y-2.5 mb-3">
              {(["edit", "tone", "platform"] as const).map((group) => (
                <div key={group}>
                  <p className="text-[10px] uppercase tracking-wider text-[var(--color-muted)] mb-1.5">
                    {group === "edit"
                      ? "Quick edits"
                      : group === "tone"
                        ? "Change tone"
                        : "Format for platform"}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {ACTIONS.filter((a) => a.group === group).map((a) => (
                      <button
                        key={a.id}
                        onClick={() => run(a.id)}
                        className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-1 text-xs hover:bg-[var(--color-muted-bg)] transition-colors"
                        title={a.description}
                      >
                        {a.label}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (custom.trim()) run("custom", custom);
              }}
              className="flex gap-2"
            >
              <Textarea
                value={custom}
                onChange={(e) => setCustom(e.target.value)}
                placeholder="Or describe what you want… (Enter to send)"
                rows={2}
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    if (custom.trim()) run("custom", custom);
                  }
                }}
                className="flex-1 resize-none"
              />
              <Button type="submit" disabled={!custom.trim()} className="self-end">
                <Send className="h-3.5 w-3.5" />
              </Button>
            </form>
          </div>
        ) : (
          <div className="p-4 flex flex-col gap-3">
            <div className="text-xs text-[var(--color-muted)] flex items-center gap-2">
              {streaming && <Loader2 className="h-3 w-3 animate-spin" />}
              {streaming ? "Writing…" : "Result"}
            </div>
            <div className="rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] p-4 text-sm whitespace-pre-wrap max-h-[40vh] overflow-y-auto">
              {output}
              {streaming && (
                <span className="inline-block w-1.5 h-4 bg-[var(--color-fg)] ml-0.5 animate-pulse align-middle" />
              )}
            </div>
            {error && <p className="text-xs text-[var(--color-danger)]">{error}</p>}
            <div className="flex justify-between gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setOutput("");
                  setError(null);
                }}
                disabled={streaming}
              >
                ← Back
              </Button>
              <div className="flex gap-2">
                <Button size="sm" variant="ghost" onClick={onClose}>
                  Discard
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    onApply(output);
                    onClose();
                  }}
                  disabled={streaming || !output}
                >
                  Replace selection
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
