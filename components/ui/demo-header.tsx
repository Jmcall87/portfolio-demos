import Link from "next/link";
import type { Demo } from "@/lib/demos";

export function DemoHeader({
  demo,
  description,
  actions,
  meta,
}: {
  demo: Demo;
  description?: string;
  actions?: React.ReactNode;
  meta?: Array<{ label: string; value: string }>;
}) {
  return (
    <header className="border-b border-line pb-8">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[11px] text-faint">
        <Link href="/" className="link-underline">
          Portfolio
        </Link>
        <span aria-hidden="true">/</span>
        <span className="text-muted">{demo.track}</span>
      </nav>

      <div className="mt-5 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <div className="flex items-center gap-3">
            <span className="font-mono text-[11px] text-accent">
              {String(demo.index).padStart(2, "0")}
            </span>
            <span className="eyebrow">{demo.track} demo · Live</span>
          </div>
          <h1 className="mt-3 text-[38px] leading-[1.04] tracking-[-0.025em] sm:text-[46px]">
            {demo.title}
          </h1>
          <p className="mt-3 text-[14.5px] leading-relaxed text-muted">
            {description ?? demo.pitch}
          </p>
        </div>

        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>

      {meta && meta.length > 0 && (
        <dl className="mt-7 flex flex-wrap gap-x-10 gap-y-3 border-t border-line pt-4">
          {meta.map((item) => (
            <div key={item.label}>
              <dt className="eyebrow">{item.label}</dt>
              <dd className="mt-1 text-[12.5px] text-ink">{item.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </header>
  );
}
