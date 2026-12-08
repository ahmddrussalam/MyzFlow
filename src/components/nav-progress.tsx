"use client";

import { useLinkStatus } from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const START_EVENT = "myzflow:navstart";

/** Call before a programmatic navigation (router.push / replace) to show the progress bar. */
export function startNavProgress() {
  window.dispatchEvent(new Event(START_EVENT));
}

/**
 * Thin bar at the top of the window while a page is on its way.
 * It starts on internal link clicks (and startNavProgress) and stops as soon
 * as the URL changes, so it can never look stuck after a navigation lands.
 */
export function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const current = `${pathname}?${search}`;
  // The URL at the moment loading started; loading ends when the URL moves on.
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const loading = startedAt !== null && startedAt === current;

  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const begin = () => {
      setStartedAt(`${window.location.pathname}?${window.location.search.replace(/^\?/, "")}`);
      clearTimeout(timeout);
      timeout = setTimeout(() => setStartedAt(null), 15_000); // never spin forever
    };
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest("a");
      if (!a || a.target || a.hasAttribute("download")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname.startsWith("/api/")) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      begin();
    };
    document.addEventListener("click", onClick, true);
    window.addEventListener(START_EVENT, begin);
    return () => {
      clearTimeout(timeout);
      document.removeEventListener("click", onClick, true);
      window.removeEventListener(START_EVENT, begin);
    };
  }, []);

  return (
    <div
      aria-hidden
      className={cn(
        "no-print pointer-events-none fixed inset-x-0 top-0 z-[60] h-[3px] transition-opacity duration-300",
        loading ? "opacity-100" : "opacity-0",
      )}
    >
      {loading && <div className="h-full origin-left animate-[nav-progress_8s_cubic-bezier(0.1,0.7,0.2,1)_forwards] bg-primary" />}
    </div>
  );
}

/** Tiny spinner inside a nav link while that link's page is loading. */
export function LinkPendingDot() {
  const { pending } = useLinkStatus();
  return (
    <span
      aria-hidden
      className={cn(
        "size-3.5 shrink-0 rounded-full border-2 border-current border-t-transparent transition-opacity",
        pending ? "animate-spin opacity-70" : "opacity-0",
      )}
    />
  );
}
