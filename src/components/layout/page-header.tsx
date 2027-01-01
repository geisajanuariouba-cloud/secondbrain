import type { ReactNode } from "react";

export function PageHeader({
  title,
  subtitle,
  icon,
  accent = "var(--primary)",
  action,
  headingLevel = 1,
}: {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  accent?: string;
  action?: ReactNode;
  headingLevel?: 1 | 2;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h1";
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
          <Heading className="sb-display text-3xl sm:text-4xl">{title}</Heading>
          {subtitle && <p className="text-sm text-text-secondary">{subtitle}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}
