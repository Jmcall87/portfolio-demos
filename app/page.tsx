import { ArrowUpRight } from "lucide-react";
import { GalleryGrid } from "@/components/gallery-grid";
import { DEMOS } from "@/lib/demos";

const HIRE_HREF =
  "mailto:mcallisterjjj1@gmail.com?subject=Project%20enquiry%20%E2%80%94%20AI%20%2F%20backend%20work";

const STATS = [
  { label: "Live demos", value: "10", note: "Working, seeded, clickable" },
  { label: "Mock by default", value: "100%", note: "No key needed to explore" },
  { label: "API keys required", value: "00", note: "Mock provider by default" },
  { label: "Setup steps", value: "01", note: "npm install && npm run dev" },
];

const CAPABILITIES = [
  {
    title: "AI that has to be right",
    copy: "Citation-first retrieval, classification with a human review step, evaluation before rollout. When the model is unsure, the interface says so.",
  },
  {
    title: "Backends with boring reliability",
    copy: "Typed schemas, idempotent jobs, sessions that expire, migrations that do not surprise anyone. The part nobody sees is the part that keeps the lights on.",
  },
  {
    title: "Tools people open on Monday",
    copy: "Internal software that replaces the spreadsheet everyone is afraid to touch — including the edge cases, the empty states and the audit trail.",
  },
];

export default function HomePage() {
  return (
    <div className="flex flex-col gap-14 sm:gap-16">
      <section aria-labelledby="intro">
        <div className="flex items-center gap-3">
          <span className="eyebrow">Portfolio · 2026</span>
          <span className="h-px w-10 bg-line" aria-hidden="true" />
          <span className="text-[11px] text-faint">Joshua Mcallister</span>
        </div>

        <h1
          id="intro"
          className="mt-6 max-w-4xl font-display text-[46px] leading-[0.96] tracking-[-0.035em] sm:text-[64px] lg:text-[76px]"
        >
          Software that
          <br className="hidden sm:block" /> earns its keep.
        </h1>

        <p className="mt-6 max-w-2xl text-[15px] leading-relaxed text-muted sm:text-[16px]">
          Ten demos of the work I take on: AI integrations that survive real data, backends with
          boring reliability, and internal tools people actually open on a Monday. All ten are
          live below — with real state, seeded data and working forms.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-2">
          <a href="#demos" className="btn btn-accent">
            Browse the demos
          </a>
          <a href={HIRE_HREF} className="btn btn-outline">
            Start a project
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </a>
          <span className="ml-1 flex items-center gap-2 text-[11px] text-faint">
            <span className="size-1.5 rounded-full bg-ok" aria-hidden="true" />
            Available from January 2026
          </span>
        </div>

        <dl className="mt-10 grid grid-cols-2 gap-px border border-line bg-line sm:grid-cols-4">
          {STATS.map((stat) => (
            <div key={stat.label} className="bg-canvas p-4">
              <dt className="eyebrow">{stat.label}</dt>
              <dd className="mt-2 font-display text-[30px] leading-none tracking-tight text-ink">
                {stat.value}
              </dd>
              <dd className="mt-2 text-[10.5px] leading-snug text-faint">{stat.note}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="capabilities">
        <div className="flex items-baseline justify-between gap-4 border-b border-line pb-3">
          <h2 id="capabilities" className="font-display text-[22px] tracking-tight">
            What I do
          </h2>
          <span className="eyebrow">Three kinds of problem</span>
        </div>

        <div className="grid gap-px bg-line sm:grid-cols-3">
          {CAPABILITIES.map((capability, index) => (
            <article key={capability.title} className="bg-canvas py-6 pr-6 sm:px-5 sm:first:pl-0">
              <span className="font-mono text-[10.5px] text-accent">
                {String(index + 1).padStart(2, "0")}
              </span>
              <h3 className="mt-3 font-display text-[19px] leading-snug tracking-tight">
                {capability.title}
              </h3>
              <p className="mt-2 text-[12.5px] leading-relaxed text-muted">{capability.copy}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="demos" aria-labelledby="demos-heading" className="scroll-mt-6">
        <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="eyebrow">The work</span>
            <h2
              id="demos-heading"
              className="mt-2 font-display text-[32px] leading-none tracking-[-0.02em] sm:text-[38px]"
            >
              Ten demos, all shipped.
            </h2>
          </div>
          <p className="max-w-sm text-[12px] leading-relaxed text-faint">
            Each demo is a working slice, not a screenshot. Open the client portal as Dana, ask the
            policy library a question, reconcile two systems, or build a quote and print it.
          </p>
        </div>

        <GalleryGrid />
      </section>

      <section
        aria-labelledby="how-to-read"
        className="flex flex-col gap-6 border border-line bg-surface p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8"
      >
        <div className="max-w-2xl">
          <h2 id="how-to-read" className="font-display text-[24px] tracking-tight">
            How to read this portfolio
          </h2>
          <p className="mt-2 text-[13px] leading-relaxed text-muted">
            Every demo has a real SQLite schema, server-side validation and a deliberate empty
            state. AI features run on a deterministic mock provider until an{" "}
            <code className="font-mono text-[11.5px] text-ink">OPENAI_API_KEY</code> is present, so
            the whole site works with zero setup — and no key ever reaches the browser.
          </p>
          <p className="mt-3 text-[11.5px] text-faint">
            {DEMOS.length} demos scoped · built with Next.js 15, TypeScript, Tailwind v4 and
            better-sqlite3.
          </p>
        </div>
        <a href={HIRE_HREF} className="btn btn-accent shrink-0">
          Hire me for the next one
          <ArrowUpRight className="size-3.5" aria-hidden="true" />
        </a>
      </section>
    </div>
  );
}
