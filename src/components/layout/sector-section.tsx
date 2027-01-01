"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function SectorSection({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  const section = useRef<HTMLElement>(null);
  useEffect(() => {
    // CloudSyncProvider delays the first render until account data is ready.
    // Restore a hash link from the old route after its target has mounted.
    if (window.location.hash === "#" + id) {
      const frame = requestAnimationFrame(() => section.current?.scrollIntoView({ block: "start" }));
      return () => cancelAnimationFrame(frame);
    }
  }, [id]);
  return <section ref={section} id={id} aria-label={label} className="sb-sector-section min-w-0 scroll-mt-24 border-t border-border pt-8">{children}</section>;
}
