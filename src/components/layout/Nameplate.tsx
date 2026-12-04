"use client";

import { useEffect, useState, type ReactNode } from "react";

/**
 * Collapses the desktop nameplate row once the page scrolls.
 * Scroll state is read on mount so a restored scroll position matches reality.
 */
export default function Nameplate({ children }: { children: ReactNode }) {
  const [compact, setCompact] = useState(false);

  useEffect(() => {
    const onScroll = () => setCompact(window.scrollY > 48);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div
      data-compact={compact ? "true" : "false"}
      className={`hidden overflow-hidden transition-[max-height,opacity] duration-300 ease-out data-[compact=true]:max-h-0 data-[compact=true]:opacity-0 md:block md:max-h-[84px] md:opacity-100`}
    >
      {children}
    </div>
  );
}
