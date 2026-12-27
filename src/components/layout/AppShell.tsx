"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { FocusTimerProvider } from "@/components/providers/FocusTimerProvider";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { UserSessionProvider } from "@/components/providers/UserSessionProvider";
import { InstallPrompt } from "@/components/pwa/InstallPrompt";
import { AffirmationBanner } from "./AffirmationBanner";
import { MobileNav } from "./MobileNav";
import { RouteProgressBar } from "./RouteProgressBar";
import { Sidebar } from "./Sidebar";
import { SitePreloader } from "./SitePreloader";

interface AppShellProps {
  children: ReactNode;
}

const STANDALONE_ROUTES = ["/login", "/signup", "/forgot-password", "/reset-password", "/auth"];

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const isStandalone = STANDALONE_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );

  if (isStandalone) {
    return (
      <ThemeProvider>
        <SitePreloader />
        <RouteProgressBar />
        {children}
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider>
      <SitePreloader />
      <RouteProgressBar />
      <UserSessionProvider>
        <FocusTimerProvider>
          <div className="flex min-h-screen w-full max-w-[100vw] flex-col overflow-x-clip lg:flex-row text-ink">
            <Sidebar />
            <div className="flex min-w-0 flex-1 flex-col overflow-x-clip">
              <MobileNav />
              <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 px-3.5 py-4 sm:px-6 lg:px-8 lg:py-5">
                <AffirmationBanner />
                {children}
              </main>
            </div>
          </div>
          <InstallPrompt />
        </FocusTimerProvider>
      </UserSessionProvider>
    </ThemeProvider>
  );
}
