"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Menu, Moon, Sun, X } from "lucide-react";
import { useTheme } from "@/components/providers/ThemeProvider";
import { clearUserSessionCache } from "@/components/providers/UserSessionProvider";
import { NAV_GROUPS, NAVIGATION_ITEMS } from "@/lib/constants/navigation";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils/cn";
import { NavIcon } from "./NavIcon";

export function MobileNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      clearUserSessionCache();
      setDrawerOpen(false);
      router.push("/login");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <>
      {/* Top Bar for Mobile & Tablet */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/75 bg-white/60 px-4 py-3.5 backdrop-blur-2xl backdrop-saturate-150 lg:hidden">
        <Link href="/" className="flex items-baseline gap-2">
          <span className="font-display text-xl font-semibold text-ink">
            Becoming Her
          </span>
          <span className="font-display text-xs italic text-rose-deep">
            2027
          </span>
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-white/60 text-rose-deep transition-colors hover:bg-white/90 cursor-pointer"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
          aria-label={drawerOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={drawerOpen}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-cream text-ink transition-colors hover:bg-champagne/60 cursor-pointer"
        >
            {drawerOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </header>

      {/* Tablet/Mobile Slide-down Drawer */}
      {drawerOpen && (
        <div className="fixed inset-x-0 top-[57px] bottom-0 z-20 overflow-y-auto border-b border-white/75 bg-white/80 px-4 py-5 shadow-[var(--shadow-elevated)] backdrop-blur-2xl lg:hidden">
          <nav aria-label="Mobile Navigation" className="space-y-5">
            {NAV_GROUPS.map((group) => {
              const items = NAVIGATION_ITEMS.filter(
                (item) => item.group === group.key
              );
              return (
                <div key={group.key} className="space-y-1.5">
                  <p className="px-3 text-[10px] font-medium tracking-[0.18em] text-ink-subtle uppercase">
                    {group.label}
                  </p>
                  <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                    {items.map((item) => {
                      const isActive =
                        item.href === "/"
                          ? pathname === "/"
                          : pathname.startsWith(item.href);

                      return (
                        <Link
                          key={item.id}
                          href={item.href}
                          onClick={() => setDrawerOpen(false)}
                          className={cn(
                            "flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-colors",
                            isActive
                              ? "bg-blush/70 font-medium text-ink"
                              : "text-ink-muted hover:bg-champagne/50 hover:text-ink"
                          )}
                        >
                          <NavIcon
                            id={item.id}
                            className={cn(
                              "h-4 w-4 shrink-0",
                              isActive ? "text-rose-deep" : "text-ink-subtle"
                            )}
                          />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </nav>

          <div className="mt-6 border-t border-border pt-4">
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-cream px-3.5 py-2.5 text-sm font-medium text-ink-muted transition-colors hover:bg-blush/50 hover:text-rose-deep disabled:opacity-50 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>{signingOut ? "Signing out..." : "Sign out"}</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
}
