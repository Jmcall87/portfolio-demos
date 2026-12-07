"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowUpRight, LayoutGrid, Menu, X } from "lucide-react";
import { DEMOS, TRACKS } from "@/lib/demos";
import { DemoIcon } from "./demo-icon";

const HIRE_HREF =
  "mailto:mcallisterjjj1@gmail.com?subject=Project%20enquiry%20%E2%80%94%20AI%20%2F%20backend%20work";

function Brand({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Link
      href="/"
      onClick={onNavigate}
      className="group flex items-center gap-3"
      aria-label="Joshua Mcallister — portfolio home"
    >
      <span className="flex size-9 shrink-0 items-center justify-center border border-line-strong font-display text-[15px] leading-none text-ink transition-colors group-hover:border-accent group-hover:text-accent">
        JR
      </span>
      <span className="min-w-0">
        <span className="block truncate font-display text-[17px] leading-tight tracking-tight">
          Joshua Mcallister
        </span>
        <span className="eyebrow mt-1 block">AI · Backend · Ops</span>
      </span>
    </Link>
  );
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const galleryActive = pathname === "/";

  return (
    <nav aria-label="Demos" className="flex flex-col gap-6">
      <ul>
        <li>
          <Link
            href="/"
            onClick={onNavigate}
            aria-current={galleryActive ? "page" : undefined}
            className={`relative flex items-center gap-2.5 rounded-[2px] px-2 py-[7px] text-[13px] transition-colors ${
              galleryActive
                ? "bg-raised text-ink"
                : "text-muted hover:bg-raised/60 hover:text-ink"
            }`}
          >
            {galleryActive && (
              <span className="absolute inset-y-1.5 left-0 w-px bg-accent" aria-hidden="true" />
            )}
            <LayoutGrid className="size-[15px] shrink-0 opacity-80" strokeWidth={1.5} aria-hidden="true" />
            <span className="flex-1 truncate">All demos</span>
            <span className="font-mono text-[10px] text-faint">{DEMOS.length}</span>
          </Link>
        </li>
      </ul>

      {TRACKS.map((track) => (
        <div key={track}>
          <p className="eyebrow mb-2 px-2">{track}</p>
          <ul className="flex flex-col gap-0.5">
            {DEMOS.filter((demo) => demo.track === track).map((demo) => {
              const href = `/demos/${demo.slug}`;
              const active = pathname === href || pathname.startsWith(`${href}/`);

              return (
                <li key={demo.slug}>
                  <Link
                    href={href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={`relative flex items-center gap-2.5 rounded-[2px] px-2 py-[7px] text-[13px] transition-colors ${
                      active ? "bg-raised text-ink" : "text-muted hover:bg-raised/60 hover:text-ink"
                    }`}
                  >
                    {active && (
                      <span
                        className="absolute inset-y-1.5 left-0 w-px bg-accent"
                        aria-hidden="true"
                      />
                    )}
                    <DemoIcon slug={demo.slug} className="size-[15px] shrink-0 opacity-80" />
                    <span className="flex-1 truncate">{demo.title}</span>
                    {demo.built ? (
                      <span className="size-[5px] shrink-0 rounded-full bg-accent" aria-hidden="true" />
                    ) : (
                      <span className="text-[8.5px] font-medium uppercase tracking-[0.1em] text-faint">
                        Soon
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function SiteShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[17rem_minmax(0,1fr)]">
      <aside className="no-print hidden border-r border-line lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col">
        <div className="border-b border-line px-5 py-6">
          <Brand />
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-6">
          <NavLinks />
        </div>

        <div className="border-t border-line px-5 py-5">
          <p className="flex items-center gap-2 text-[11px] text-muted">
            <span className="size-1.5 rounded-full bg-ok" aria-hidden="true" />
            Two slots open · Q1 2026
          </p>
          <a href={HIRE_HREF} className="btn btn-accent mt-3 w-full">
            Hire me
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </a>
          <p className="mt-3 text-[10.5px] leading-relaxed text-faint">
            AI integration, APIs and internal tools. Remote from Portland, OR.
          </p>
        </div>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col">
        <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-line bg-canvas/95 px-4 py-3 backdrop-blur lg:hidden">
          <Brand />
          <div className="flex items-center gap-1">
            <a href={HIRE_HREF} className="btn btn-accent h-8 text-[12px]">
              Hire me
            </a>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="btn btn-ghost size-8 px-0"
              aria-label="Open navigation"
              aria-expanded={open}
            >
              <Menu className="size-[18px]" aria-hidden="true" />
            </button>
          </div>
        </header>

        <main
          id="content"
          className="app-main mx-auto w-full max-w-[1200px] flex-1 px-5 py-8 sm:px-8 sm:py-10 lg:px-12 lg:py-14"
        >
          {children}
        </main>

        <footer className="no-print border-t border-line px-5 py-9 sm:px-8 lg:px-12">
          <div className="mx-auto flex max-w-[1200px] flex-col gap-7 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-display text-xl tracking-tight">Mcallister Studio</p>
              <p className="mt-1.5 max-w-md text-[13px] leading-relaxed text-muted">
                AI integration, backend systems and internal tools for teams that have outgrown
                spreadsheets. Portland, OR — working remotely.
              </p>
              <p className="mt-3 text-[11px] text-faint">
                © 2026 Joshua Mcallister. Every demo runs on seeded data; reset it with{" "}
                <code className="font-mono text-[10.5px] text-muted">npm run db:reset</code>.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/" className="btn btn-outline">
                All demos
              </Link>
              <a href={HIRE_HREF} className="btn btn-accent">
                Hire me
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>
        </footer>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-canvas lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation"
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <Brand onNavigate={() => setOpen(false)} />
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="btn btn-ghost size-9 px-0"
              aria-label="Close navigation"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-6">
            <NavLinks onNavigate={() => setOpen(false)} />
          </div>

          <div className="border-t border-line px-4 py-4">
            <p className="mb-2 flex items-center gap-2 text-[11px] text-muted">
              <span className="size-1.5 rounded-full bg-ok" aria-hidden="true" />
              Two slots open · Q1 2026
            </p>
            <a href={HIRE_HREF} className="btn btn-accent w-full" onClick={() => setOpen(false)}>
              Hire me
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
