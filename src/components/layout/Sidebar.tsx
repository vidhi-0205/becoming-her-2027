"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Moon, Sun } from "lucide-react";
import { useTheme } from "@/components/providers/ThemeProvider";
import { clearUserSessionCache } from "@/components/providers/UserSessionProvider";
import { useAffirmations } from "@/hooks/useAffirmations";
import { useAuthUser } from "@/hooks/useAuthUser";
import { NAV_GROUPS, NAVIGATION_ITEMS } from "@/lib/constants/navigation";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils/cn";
import { NavIcon } from "./NavIcon";

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile } = useAuthUser();
  const { theme, toggleTheme } = useTheme();
  const { pool: affirmationPool } = useAffirmations();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      clearUserSessionCache();
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

  const displayName =
    profile?.full_name?.trim() || user?.email?.split("@")[0] || "2027 Member";

  return (
    <aside className="hidden lg:flex lg:w-68 lg:shrink-0 lg:flex-col lg:p-4 lg:pr-0 lg:sticky lg:top-0 lg:h-screen">
      <div className="glass-panel flex min-h-0 flex-1 flex-col justify-between rounded-[28px] px-4 py-6">
        <div className="flex min-h-0 flex-1 flex-col gap-5">
          {/* macOS Window Dots + Editorial Brand */}
          <Link href="/" className="block shrink-0 px-3 group">
            <div className="mb-3 flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#f497ad]/90 shadow-inner" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#f7cfa0]/90 shadow-inner" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#b8dfc1]/90 shadow-inner" />
            </div>
            <p className="text-[10px] font-medium tracking-[0.24em] text-rose-deep uppercase">
              Personal Life OS
            </p>
            <h2 className="mt-0.5 font-display text-2xl font-semibold tracking-tight text-ink transition-colors group-hover:text-rose-deep">
              Becoming Her
            </h2>
            <p className="font-display text-xs italic text-ink-muted">
              Edition · 2027
            </p>
          </Link>

          {/* Grouped Navigation */}
          <nav
            aria-label="Primary Navigation"
            className="min-h-0 flex-1 space-y-4 overflow-y-auto pr-1"
          >
            {NAV_GROUPS.map((group) => {
              const items = NAVIGATION_ITEMS.filter(
                (item) => item.group === group.key
              );
              return (
                <div key={group.key} className="space-y-0.5">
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
                          "flex items-center gap-3 rounded-2xl px-3 py-2 text-sm transition-all duration-200 ease-out",
                          isActive
                            ? "bg-white/85 font-medium text-ink shadow-[0_6px_18px_-10px_rgba(190,90,122,0.4)] border border-white"
                            : "text-ink-muted hover:bg-white/50 hover:text-ink"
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

        {/* Floating Affirmation, Theme Toggle & User Footer */}
        <div className="mt-4 shrink-0 space-y-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle dark/light theme"
            className="flex w-full items-center justify-between rounded-2xl border border-white/80 bg-white/55 px-3.5 py-2 text-xs font-medium text-ink backdrop-blur-md transition-all hover:bg-white/80 cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              {theme === "dark" ? (
                <Moon className="h-3.5 w-3.5 text-rose-deep" />
              ) : (
                <Sun className="h-3.5 w-3.5 text-rose-deep" />
              )}
              <span>{theme === "dark" ? "English Rose Dark" : "Pink Glass Light"}</span>
            </span>
            <span
              className={cn(
                "flex h-4 w-7 items-center rounded-full p-0.5 transition-colors",
                theme === "dark" ? "bg-rose justify-end" : "bg-[#e9cbd6] justify-start"
              )}
            >
              <span className="h-3 w-3 rounded-full bg-white shadow-sm" />
            </span>
          </button>
          {affirmationPool.length > 0 && (
            <Link
              href="/goals"
              className="block rounded-2xl border border-white/80 bg-gradient-to-br from-[#ffeef4]/65 to-[#f1eafb]/65 px-3.5 py-2.5 backdrop-blur-md transition-all hover:bg-white/75"
            >
              <p className="text-[9px] font-medium tracking-[0.2em] text-rose-deep uppercase">
                Affirmation
              </p>
              <p className="mt-0.5 line-clamp-2 font-display text-xs italic leading-snug text-ink">
                &ldquo;{affirmationPool[0].text}&rdquo;
              </p>
            </Link>
          )}
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/80 bg-white/55 px-3 py-2.5 backdrop-blur-md">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-ink">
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
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-blush/80 hover:text-rose-deep disabled:opacity-50 cursor-pointer"
            >
              <LogOut className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
