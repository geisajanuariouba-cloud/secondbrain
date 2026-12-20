"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";
import { MobileNav } from "./mobile-nav";
import { AIFab } from "./ai-fab";

export function AppFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/login") return <main>{children}</main>;

  const fullRoutine = pathname === "/rotina";

  return (
    <div className={fullRoutine ? "flex h-dvh flex-col overflow-hidden" : undefined}>
      <div className={fullRoutine ? "flex min-h-0 flex-1" : "flex min-h-screen"}>
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar />
          <main className={fullRoutine ? "sb-main min-h-0 flex-1 overflow-hidden" : "sb-main flex-1 px-4 pb-28 pt-5 sm:px-6 lg:px-9 lg:pb-12 lg:pt-7"}>
            {children}
          </main>
        </div>
      </div>
      <MobileNav inFlow={fullRoutine} />
      <AIFab />
    </div>
  );
}
