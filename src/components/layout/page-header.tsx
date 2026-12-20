import type { ReactNode } from "react";

export function PageHeader({
  title,
  subtitle,
  icon,
  accent = "var(--primary)",
  action,
}: {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  accent?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
      <div className="flex min-w-0 items-center gap-3 sm:gap-4">
        {icon && (
          <div
            className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl sm:h-12 sm:w-12"
            style={{ color: accent, background: `color-mix(in srgb, ${accent} 14%, transparent)` }}
          >
            {icon}
          </div>
        )}
        <div>
          <h1 className="sb-display text-3xl sm:text-4xl">{title}</h1>
          {subtitle && <p className="text-sm text-text-secondary">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}
