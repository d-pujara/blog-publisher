import { Skeleton } from "@/components/ui/skeleton";

export default function BlogLoading() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-20">
      {/* Masthead skeleton */}
      <header className="mb-20 flex flex-col items-center">
        <Skeleton className="h-14 w-72" />
        <Skeleton className="mt-6 h-5 w-96 max-w-full" />
        <Skeleton className="mt-2 h-5 w-80 max-w-full" />
      </header>

      {/* Featured skeleton */}
      <section className="mb-20 grid gap-8 sm:grid-cols-[1fr_1.2fr] sm:gap-10">
        <Skeleton className="aspect-video w-full" />
        <div className="flex flex-col justify-center">
          <Skeleton className="mb-3 h-3 w-24" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="mt-2 h-9 w-3/4" />
          <Skeleton className="mt-4 h-4 w-full" />
          <Skeleton className="mt-2 h-4 w-5/6" />
          <Skeleton className="mt-5 h-4 w-32" />
        </div>
      </section>

      {/* Archive skeleton */}
      <section className="mb-20">
        <Skeleton className="mb-8 h-6 w-32" />
        <Skeleton className="mb-3 h-3 w-16" />
        <div className="space-y-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="flex items-baseline justify-between gap-4 border-b border-[var(--color-border)] pb-3"
            >
              <Skeleton className="h-6 w-2/3" />
              <Skeleton className="h-4 w-20" />
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
