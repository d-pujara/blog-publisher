"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function AppError({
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
    <div className="flex min-h-screen items-center justify-center p-8">
      <div className="mx-auto w-full max-w-md rounded-[var(--radius)] border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center shadow-sm">
        <h2 className="font-serif text-2xl text-[var(--color-fg)]">
          Something went off the page
        </h2>
        <p className="mt-3 text-sm text-[var(--color-muted)]">
          We ran into an unexpected issue. You can try again or come back in a
          moment.
        </p>
        {error.message && (
          <p className="mt-4 break-words font-mono text-xs text-[var(--color-muted)]">
            {error.message}
          </p>
        )}
        <div className="mt-6 flex justify-center">
          <Button onClick={reset} variant="primary">
            Try again
          </Button>
        </div>
      </div>
    </div>
  );
}
