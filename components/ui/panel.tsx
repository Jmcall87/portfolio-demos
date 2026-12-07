import { classNames } from "@/lib/format";

export function Panel({
  title,
  caption,
  action,
  children,
  className,
  bodyClassName,
}: {
  title?: string;
  caption?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={classNames("panel", className)}>
      {(title || action) && (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            {title && (
              <h2 className="font-display text-[18px] leading-tight tracking-tight">{title}</h2>
            )}
            {caption && (
              <p className="mt-1 text-[11px] leading-relaxed text-faint">{caption}</p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      <div className={classNames("px-5 py-4", bodyClassName)}>{children}</div>
    </section>
  );
}
