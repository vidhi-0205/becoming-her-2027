"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { useAuthUser } from "@/hooks/useAuthUser";
import { NAV_GROUPS, NAVIGATION_ITEMS } from "@/lib/constants/navigation";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils/cn";
import { NavIcon } from "./NavIcon";

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile } = useAuthUser();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

  const displayName =
    profile?.full_name?.trim() || user?.email?.split("@")[0] || "2027 Member";

  return (
    <aside className="hidden lg:flex lg:w-68 lg:shrink-0 lg:flex-col lg:justify-between border-r border-border bg-surface/85 px-4 py-7 lg:sticky lg:top-0 lg:h-screen">
      <div className="flex min-h-0 flex-1 flex-col gap-6">
        {/* Editorial Brand Mark */}
        <Link href="/" className="block shrink-0 px-3 group">
          <p className="text-[10px] font-medium tracking-[0.25em] text-rose-deep uppercase">
            Personal Life OS
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-ink transition-colors group-hover:text-rose-deep">
            Becoming Her
          </h2>
          <p className="font-display text-sm italic text-ink-muted">
            Edition · 2027
          </p>
        </Link>

        {/* Grouped Navigation Links */}
        <nav
          aria-label="Primary Navigation"
          className="min-h-0 flex-1 space-y-5 overflow-y-auto pr-1"
        >
          {NAV_GROUPS.map((group) => {
            const items = NAVIGATION_ITEMS.filter(
              (item) => item.group === group.key
            );
            return (
              <div key={group.key} className="space-y-1">
                <p className="px-3 pb-1 text-[10px] font-medium tracking-[0.18em] text-ink-subtle uppercase">
                  {group.label}
                </p>
                {items.map((item) => {
                  const isActive =
                    item.href === "/"
                      ? pathname === "/"
                      : pathname.startsWith(item.href);

                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      className={cn(
                        "flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-all duration-200 ease-out",
                        isActive
                          ? "bg-blush/70 font-medium text-ink shadow-[var(--shadow-card)]"
                          : "text-ink-muted hover:bg-champagne/50 hover:text-ink"
                      )}
                    >
                      <NavIcon
                        id={item.id}
                        className={cn(
                          "h-4 w-4 shrink-0 transition-colors",
                          isActive ? "text-rose-deep" : "text-ink-subtle"
                        )}
                      />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            );
          })}
        </nav>
      </div>

      {/* User Footer */}
      <div className="mt-4 shrink-0 border-t border-border/70 pt-4">
        <div className="flex items-center justify-between gap-2 rounded-xl border border-border bg-cream/70 px-3 py-2.5">
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-ink">
              {displayName}
            </p>
            {user?.email && (
              <p className="truncate text-[11px] text-ink-subtle">
                {user.email}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            title="Sign out"
            aria-label="Sign out"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-blush/60 hover:text-rose-deep disabled:opacity-50 cursor-pointer"
          >
            <LogOut className="h-4 w-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </aside>
  );
}
