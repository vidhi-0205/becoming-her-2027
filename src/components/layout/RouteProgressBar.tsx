"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";

export function RouteProgressBar() {
  const pathname = usePathname();
  const [navigating, setNavigating] = useState(false);
  const lastPathRef = useRef(pathname);
  const timerRef = useRef<number | null>(null);

  // Stop the bar whenever the pathname changes (defer state update to avoid sync effect warning)
  useEffect(() => {
    if (lastPathRef.current !== pathname) {
      lastPathRef.current = pathname;
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      Promise.resolve().then(() => setNavigating(false));
    }
  }, [pathname]);

  // Listen for internal link clicks to show immediate progress feedback
  useEffect(() => {
    const handleClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a");
      if (!anchor) return;

      const href = anchor.getAttribute("href");
      if (!href || anchor.target === "_blank" || anchor.hasAttribute("download")) {
        return;
      }
      if (href.startsWith("http") || href.startsWith("mailto:") || href.startsWith("#")) {
        return;
      }

      const nextPath = href.split("?")[0].split("#")[0];
      if (!nextPath || nextPath === lastPathRef.current) return;

      setNavigating(true);

      // Safety auto-hide so the bar never gets stuck if navigation is cancelled
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        setNavigating(false);
        timerRef.current = null;
      }, 6000);
    };

    document.addEventListener("click", handleClick, true);
    return () => {
      document.removeEventListener("click", handleClick, true);
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  if (!navigating) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px] overflow-hidden bg-blush/40"
    >
      <div className="route-progress-bar h-full w-1/2 rounded-full bg-gradient-to-r from-transparent via-rose-deep to-lavender shadow-[0_0_12px_rgba(217,122,152,0.75)]" />
    </div>
  );
}
