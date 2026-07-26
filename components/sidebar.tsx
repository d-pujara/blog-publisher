"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileText, PencilLine, Settings, ExternalLink, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { Logo } from "@/components/logo";

const NAV = [
  { href: "/", label: "Posts", icon: FileText },
  { href: "/editor/new", label: "New post", icon: PencilLine },
  { href: "/me", label: "Your voice", icon: Sparkles },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar({ userEmail }: { userEmail?: string }) {
  const pathname = usePathname();
  const router = useRouter();

  async function signOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.replace("/login");
  }

  return (
    <aside className="flex h-screen w-60 shrink-0 flex-col border-r border-[var(--color-border)] bg-[var(--color-surface)] p-4">
      <div className="px-2 pb-6">
        <Link href="/" className="inline-flex items-center text-[var(--color-fg)]">
          <Logo wordmark size={20} />
        </Link>
      </div>
      <nav className="flex flex-1 flex-col gap-0.5">
        {NAV.map((item) => {
          const Icon = item.icon;
          const isActive = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-[var(--color-muted)] transition-colors hover:bg-[var(--color-muted-bg)] hover:text-[var(--color-fg)]",
                isActive && "bg-[var(--color-muted-bg)] text-[var(--color-fg)]"
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </Link>
          );
        })}
        <Link
          href="/blog"
          target="_blank"
          className="mt-2 flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-[var(--color-muted)] transition-colors hover:bg-[var(--color-muted-bg)] hover:text-[var(--color-fg)]"
        >
          <ExternalLink className="h-4 w-4" />
          View blog
        </Link>
      </nav>
      <div className="border-t border-[var(--color-border)] pt-3 mt-3">
        {userEmail && (
          <p className="px-2 text-xs text-[var(--color-muted)] mb-1 truncate" title={userEmail}>
            {userEmail}
          </p>
        )}
        <button
          onClick={signOut}
          className="w-full rounded-md px-2 py-1.5 text-left text-sm text-[var(--color-muted)] transition-colors hover:bg-[var(--color-muted-bg)] hover:text-[var(--color-fg)]"
        >
          Sign out
        </button>
      </div>
    </aside>
  );
}
