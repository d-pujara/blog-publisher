"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function BlogError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center px-6 py-20 text-center">
      <h1 className="font-serif text-4xl tracking-tight text-[var(--color-fg)]">
        This essay won&apos;t load
      </h1>
      <p className="mt-4 italic text-[var(--color-muted)]">
        Something interrupted the page on its way to you.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Button onClick={reset} variant="primary">
          Try again
        </Button>
        <Link
          href="/blog"
          className="text-sm text-[var(--color-accent)] hover:underline"
        >
          ← Back to all essays
        </Link>
      </div>
    </main>
  );
}
