"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { DEMOS, TRACKS, type Demo, type Track } from "@/lib/demos";
import { DemoIcon } from "./demo-icon";

type Filter = "All" | Track;

const FILTERS: Filter[] = ["All", ...TRACKS];

function DemoCard({ demo }: { demo: Demo }) {
  return (
    <Link
      href={`/demos/${demo.slug}`}
      className={`group relative flex flex-col border p-5 transition-colors sm:p-6 ${
        demo.built
          ? "border-line bg-surface hover:border-line-strong hover:bg-[#131318]"
          : "border-line/70 bg-transparent hover:border-line-strong hover:bg-surface/50"
      }`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <span className="font-mono text-[10.5px] text-faint">
            {String(demo.index).padStart(2, "0")}
          </span>
          <span className="eyebrow">{demo.track}</span>
        </div>
        <DemoIcon
          slug={demo.slug}
          className="size-4 text-faint transition-colors group-hover:text-accent"
        />
      </div>

      <h3 className="mt-5 font-display text-[25px] leading-[1.1] tracking-[-0.02em] text-ink">
        {demo.title}
      </h3>
      <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{demo.pitch}</p>

      <div className="mt-5 border-t border-line pt-3">
        <p className="eyebrow">Commercial problem</p>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-faint">{demo.problem}</p>
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {demo.tags.map((tag) => (
          <span key={tag} className="chip">
            {tag}
          </span>
        ))}
      </div>

      <div className="mt-auto flex items-center justify-between gap-3 pt-6">
        {demo.built ? (
          <span className="flex items-center gap-1.5 text-[11px] text-muted">
            <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" />
            Live demo
          </span>
        ) : (
          <span className="flex items-center gap-1.5 text-[11px] text-faint">
            <span className="size-1.5 rounded-full border border-faint" aria-hidden="true" />
            In build order
          </span>
        )}

        <span className="flex items-center gap-1.5 text-[11.5px] text-ink">
          {demo.built ? "Open demo" : "See the plan"}
          <ArrowUpRight
            className="size-3.5 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </span>
      </div>
    </Link>
  );
}

export function GalleryGrid() {
  const [filter, setFilter] = useState<Filter>("All");

  const demos = useMemo(
    () => (filter === "All" ? DEMOS : DEMOS.filter((demo) => demo.track === filter)),
    [filter],
  );

  return (
    <div>
      <div className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter demos by track">
          {FILTERS.map((option) => {
            const count =
              option === "All" ? DEMOS.length : DEMOS.filter((demo) => demo.track === option).length;
            const active = filter === option;

            return (
              <button
                key={option}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(option)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11.5px] transition-colors ${
                  active
                    ? "border-accent/60 bg-[#1a1712] text-accent"
                    : "border-line text-muted hover:border-line-strong hover:text-ink"
                }`}
              >
                {option === "All" ? "All work" : option}
                <span className={active ? "text-accent/70" : "text-faint"}>{count}</span>
              </button>
            );
          })}
        </div>

        <p className="text-[11.5px] text-faint" aria-live="polite">
          Showing {demos.length} of {DEMOS.length} · {DEMOS.filter((demo) => demo.built).length} live
        </p>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {demos.map((demo) => (
          <DemoCard key={demo.slug} demo={demo} />
        ))}
      </div>
    </div>
  );
}
