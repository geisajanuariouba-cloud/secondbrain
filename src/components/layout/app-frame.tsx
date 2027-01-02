"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Sidebar } from "./sidebar";
import { Topbar } from "./topbar";
import { MobileNav } from "./mobile-nav";
import HealthNavigation from "@/app/saude/health-navigation";

export function AppFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/login") return <main>{children}</main>;

  const fullRoutine = pathname === "/rotina";
  const health = pathname === "/saude";

  return (
    <div className={fullRoutine ? "flex h-dvh flex-col overflow-hidden" : undefined}>
      <div className={fullRoutine ? "flex min-h-0 flex-1" : "flex min-h-screen"}>
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar healthNavigation={health ? <HealthNavigation /> : undefined} />
          <main className={fullRoutine ? "sb-main min-h-0 flex-1 overflow-hidden" : "sb-main sb-main-wide flex-1 pb-28 pt-4 lg:pb-12 lg:pt-5"+(health?" health-ref-main":"")}>
            {children}
          </main>
        </div>
      </div>
      <MobileNav inFlow={fullRoutine} />
    </div>
  );
}
