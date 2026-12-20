"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BrandMark } from "./brand";
import { MODULES } from "@/lib/modules";
import { cn } from "@/lib/utils";

export function Sidebar() {
  const pathname = usePathname();
  const rail = useRef<HTMLElement>(null);
  const [expanded, setExpanded] = useState(false);
  const current = useRef(false);
  const keyboard = useRef(false);
  const suppressHover = useRef(false);
  const openTimer = useRef<number | undefined>(undefined);
  const closeTimer = useRef<number | undefined>(undefined);
  const change = (next: boolean) => {
    current.current = next;
    setExpanded(next);
  };

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px) and (hover: hover) and (pointer: fine)");
    let x = Infinity;
    const resetTimers = () => {
      window.clearTimeout(openTimer.current);
      window.clearTimeout(closeTimer.current);
      openTimer.current = closeTimer.current = undefined;
    };
    const closeLater = () => {
      if (keyboard.current || closeTimer.current !== undefined) return;
      closeTimer.current = window.setTimeout(() => {
        closeTimer.current = undefined;
        if (!keyboard.current && x > (rail.current?.getBoundingClientRect().right ?? 74)) change(false);
      }, 45);
    };
    const move = (event: PointerEvent) => {
      if (!media.matches || event.pointerType !== "mouse" || !rail.current) return;
      x = event.clientX;
      const edge = rail.current.getBoundingClientRect().right;
      if (suppressHover.current) {
        if (x > 94) suppressHover.current = false;
        else return;
      }
      if (current.current) {
        if (x <= edge) {
          window.clearTimeout(closeTimer.current);
          closeTimer.current = undefined;
        } else closeLater();
      } else if (x <= 94) {
        if (openTimer.current === undefined) openTimer.current = window.setTimeout(() => {
          openTimer.current = undefined;
          if (x <= 94 && !suppressHover.current) change(true);
        }, 80);
      } else {
        window.clearTimeout(openTimer.current);
        openTimer.current = undefined;
      }
    };
    const leave = () => {
      x = Infinity;
      resetTimers();
      if (current.current) closeLater();
    };
    const reset = () => {
      resetTimers();
      keyboard.current = false;
      suppressHover.current = false;
      change(false);
    };
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("mouseleave", leave);
    window.addEventListener("blur", reset);
    media.addEventListener("change", reset);
    return () => {
      resetTimers();
      document.removeEventListener("pointermove", move);
      document.removeEventListener("mouseleave", leave);
      window.removeEventListener("blur", reset);
      media.removeEventListener("change", reset);
    };
  }, []);

  const toggle = () => {
    window.clearTimeout(openTimer.current);
    window.clearTimeout(closeTimer.current);
    openTimer.current = closeTimer.current = undefined;
    suppressHover.current = current.current;
    keyboard.current = false;
    change(!current.current);
  };

  return (
    <div className="hidden w-[74px] shrink-0 lg:block">
    <aside
      ref={rail}
      data-expanded={expanded}
      className="sb-sidebar fixed inset-y-0 left-0 z-40 flex w-[74px] flex-col border-r border-border bg-bg-elevated"
      onPointerLeave={(event) => {
        if (event.pointerType !== "mouse" || !current.current || keyboard.current) return;
        window.clearTimeout(closeTimer.current);
        closeTimer.current = undefined;
        change(false);
      }}
      onFocusCapture={(event) => {
        if (event.target.matches(":focus-visible") && event.target.closest("nav")) {
          keyboard.current = true;
          change(true);
        }
      }}
      onBlurCapture={(event) => {
        if (keyboard.current && !event.currentTarget.contains(event.relatedTarget)) {
          keyboard.current = false;
          change(false);
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape" && current.current) {
          event.preventDefault();
          toggle();
          rail.current?.querySelector("button")?.focus();
        }
      }}
    >
      <button
        type="button"
        className="sb-sidebar-toggle mb-3 grid size-10 shrink-0 place-items-center self-start rounded-xl text-text-secondary hover:bg-surface-hover hover:text-text"
        aria-label={expanded ? "Minimizar menu lateral" : "Expandir menu lateral"}
        title={expanded ? "Minimizar menu lateral" : "Expandir menu lateral"}
        aria-expanded={expanded}
        aria-controls="sb-sidebar-nav"
        onClick={toggle}
      >
        {expanded ? <PanelLeftClose size={19} aria-hidden /> : <PanelLeftOpen size={19} aria-hidden />}
      </button>
      <Link href="/" aria-label="Second Brain — Início" className="sb-sidebar-brand mb-4 flex shrink-0 items-center gap-3">
        <BrandMark />
        <div className="sb-sidebar-detail">
          <p className="sb-display text-xl">Second Brain</p>
          <p className="text-xs text-text-muted">Espaço pessoal</p>
        </div>
      </Link>

      <nav id="sb-sidebar-nav" aria-label="Módulos" className="flex min-w-0 flex-1 flex-col gap-0.5 overflow-y-auto overflow-x-hidden">
        {MODULES.map((m) => {
          const active = pathname === m.href || (m.href !== "/" && pathname.startsWith(m.href));
          const Icon = m.icon;
          return (
            <div key={m.key}>
              {m.groupLabel && (
                <p className="sb-sidebar-detail sb-sidebar-section mb-1 mt-3 px-3 text-[10px] font-bold tracking-widest text-text-muted">
                  {m.groupLabel}
                </p>
              )}
              <Link
                href={m.available ? m.href : "#"}
                aria-label={m.available ? m.label : `${m.label} (em breve)`}
                title={!expanded ? m.label : undefined}
                aria-current={active ? "page" : undefined}
                aria-disabled={!m.available}
                onClick={(e) => !m.available && e.preventDefault()}
                className={cn(
                  "sb-nav-link sb-sidebar-link group relative flex items-center rounded-xl text-sm font-medium transition-colors",
                  active ? "text-text" : "text-text-secondary hover:bg-surface-hover hover:text-text",
                  !m.available && "cursor-not-allowed opacity-55 hover:bg-transparent"
                )}
              >
                {active && (
                  <motion.div
                    layoutId="sidebar-active"
                    className="absolute inset-0 rounded-xl border border-border bg-surface shadow-[var(--shadow-sm)]"
                    transition={{ type: "spring", stiffness: 380, damping: 30 }}
                  />
                )}
                <span
                  className="relative z-10 grid h-6 w-6 shrink-0 place-items-center rounded-lg"
                  style={{
                    color: active ? m.accent : undefined,
                    background: active ? `color-mix(in srgb, ${m.accent} 14%, transparent)` : undefined,
                  }}
                >
                  <Icon size={15} />
                </span>
                <span className="sb-sidebar-detail relative z-10 flex-1 text-[13px]">{m.label}</span>
                {!m.available && (
                  <span className="sb-sidebar-detail relative z-10 rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-semibold text-text-muted">
                    Em breve
                  </span>
                )}
              </Link>
            </div>
          );
        })}
      </nav>

      <div className="sb-sidebar-detail sb-sidebar-footer mt-4 rounded-xl border border-border bg-surface p-3">
        <p className="text-xs font-semibold text-text">Foco · Medicina</p>
        <p className="mt-1 text-[11px] leading-snug text-text-muted">
          USP · UNICAMP · UNESP · FUVEST · ENEM
        </p>
      </div>
    </aside>
    </div>
  );
}
