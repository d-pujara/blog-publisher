import * as React from "react";
import { cn } from "@/lib/utils";

export function Skeleton({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "animate-pulse rounded-md bg-[var(--color-muted-bg)]",
        className
      )}
      {...props}
    />
  );
}

const WIDTHS = ["w-full", "w-11/12", "w-10/12", "w-9/12", "w-8/12", "w-7/12"];

export function SkeletonText({
  lines = 3,
  className,
}: {
  lines?: number;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-2", className)}>
      {Array.from({ length: lines }).map((_, i) => {
        const isLast = i === lines - 1;
        const widthClass = isLast
          ? WIDTHS[Math.min(lines + 1, WIDTHS.length - 1)]
          : WIDTHS[i % WIDTHS.length];
        return (
          <Skeleton key={i} className={cn("h-4", widthClass)} />
        );
      })}
    </div>
  );
}
