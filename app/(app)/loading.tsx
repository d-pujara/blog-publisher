import { Skeleton, SkeletonText } from "@/components/ui/skeleton";

export default function AppLoading() {
  return (
    <div className="flex min-h-screen">
      {/* Sidebar skeleton */}
      <aside className="flex h-screen w-60 shrink-0 flex-col border-r border-[var(--color-border)] bg-[var(--color-surface)] p-4">
        <div className="px-2 pb-6">
          <Skeleton className="h-5 w-28" />
        </div>
        <nav className="flex flex-1 flex-col gap-1">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="flex items-center gap-2 rounded-md px-2 py-1.5"
            >
              <Skeleton className="h-4 w-4 rounded" />
              <Skeleton className="h-4 w-20" />
            </div>
          ))}
        </nav>
        <div className="mt-3 border-t border-[var(--color-border)] pt-3">
          <Skeleton className="mb-2 h-3 w-32" />
          <Skeleton className="h-4 w-16" />
        </div>
      </aside>

      {/* Content skeleton */}
      <main className="flex-1 overflow-auto">
        <div className="mx-auto max-w-3xl p-10">
          <Skeleton className="mb-4 h-10 w-2/3" />
          <Skeleton className="mb-8 h-4 w-1/3" />
          <div className="space-y-6">
            <SkeletonText lines={3} />
            <SkeletonText lines={4} />
            <SkeletonText lines={3} />
          </div>
        </div>
      </main>
    </div>
  );
}
