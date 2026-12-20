"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Ellipsis, X } from "lucide-react";
import { MODULES } from "@/lib/modules";
import { cn } from "@/lib/utils";

const PRIMARY = ["dashboard", "rotina", "estudos", "financeiro"];
const LABEL: Record<string, string> = { dashboard: "Início", financeiro: "Finanças" };

export function MobileNav({ inFlow = false }: { inFlow?: boolean }) {
  const pathname = usePathname();
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const expanded = menuPath === pathname;
  const items = MODULES.filter((m) => PRIMARY.includes(m.key));
  return (
    <nav aria-label="Navegação móvel" className={cn("sb-mobile-nav z-50 border-t border-border bg-bg/95 px-2 pt-2 backdrop-blur-xl lg:hidden", inFlow ? "relative shrink-0" : "fixed inset-x-0 bottom-0")}>
      {expanded && (
        <div id="mobile-modules" className="absolute inset-x-2 bottom-full mb-2 max-h-[min(66svh,32rem)] overflow-y-auto rounded-2xl border border-border bg-surface p-3 shadow-[var(--shadow-lg)]">
          <div className="mb-2 flex items-center justify-between px-2">
            <p className="sb-eyebrow">Todos os módulos</p>
            <button aria-label="Fechar módulos" className="grid h-10 w-10 place-items-center rounded-xl hover:bg-surface-hover" onClick={() => setMenuPath(null)}><X size={18} /></button>
          </div>
          <div className="grid grid-cols-2 gap-1">
            {MODULES.filter((m) => m.available).map(({ key, href, label, icon: Icon, accent }) => (
              <Link key={key} href={href} prefetch={false} onClick={() => setMenuPath(null)} aria-current={pathname === href ? "page" : undefined} className="flex min-h-11 items-center gap-2 rounded-lg px-2 py-2 text-xs text-text-secondary hover:bg-surface-hover aria-[current=page]:bg-primary-soft aria-[current=page]:font-semibold">
                <Icon aria-hidden="true" className="shrink-0" size={16} style={{ color: accent }} />{label}
              </Link>
            ))}
          </div>
        </div>
      )}
      <div className="grid grid-cols-5 items-stretch gap-0.5">
        {items.map(({ key, href, label, icon: Icon }) => {
          const active = pathname === href || (href !== "/" && pathname.startsWith(href + "/"));
          return (
            <Link key={key} href={href} aria-current={active ? "page" : undefined} onClick={() => setMenuPath(null)}
              className={cn("flex min-h-11 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[10px] font-semibold", active ? "bg-primary-soft text-primary" : "text-text-muted hover:bg-surface-hover")}>
              <Icon size={18} aria-hidden="true" />{LABEL[key] ?? label}
            </Link>
          );
        })}
        <button type="button" aria-expanded={expanded} aria-controls={expanded ? "mobile-modules" : undefined} onClick={() => setMenuPath(expanded ? null : pathname)} className="flex min-h-11 flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[10px] font-semibold text-text-muted hover:bg-surface-hover aria-expanded:bg-primary-soft aria-expanded:text-primary">
          <Ellipsis size={18} aria-hidden="true" />Mais
        </button>
      </div>
    </nav>
  );
}
