import type { LucideIcon } from "lucide-react";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className = "",
}: {
  icon?: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-col items-start gap-3 border border-dashed border-line px-5 py-8 ${className}`}
    >
      {Icon && (
        <span className="flex size-8 items-center justify-center border border-line text-faint">
          <Icon className="size-4" strokeWidth={1.5} aria-hidden="true" />
        </span>
      )}
      <div>
        <p className="font-display text-[17px] leading-tight text-ink">{title}</p>
        <p className="mt-1 max-w-sm text-[12.5px] leading-relaxed text-muted">{description}</p>
      </div>
      {action}
    </div>
  );
}
