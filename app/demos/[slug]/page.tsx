import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Lock } from "lucide-react";
import { DemoHeader } from "@/components/ui/demo-header";
import { Panel } from "@/components/ui/panel";
import { DEMOS, getDemo } from "@/lib/demos";

const HIRE_HREF =
  "mailto:mcallisterjjj1@gmail.com?subject=Project%20enquiry%20%E2%80%94%20AI%20%2F%20backend%20work";

export function generateStaticParams() {
  return DEMOS.filter((demo) => !demo.built).map((demo) => ({ slug: demo.slug }));
}

export default async function ComingSoonPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const demo = getDemo(slug);

  if (!demo || demo.built) notFound();

  const others = DEMOS.filter((candidate) => !candidate.built);

  return (
    <div>
      <DemoHeader
        demo={demo}
        description={demo.pitch}
        actions={
          <>
            <Link href="/" className="btn btn-outline">
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              All demos
            </Link>
            <a href={HIRE_HREF} className="btn btn-accent">
              Hire me
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </a>
          </>
        }
        meta={[
          { label: "Track", value: demo.track },
          { label: "Status", value: "Scoped · in build order" },
          { label: "Planned scope", value: demo.scope },
          { label: "Intended stack", value: demo.stack.join(" · ") },
        ]}
      />

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
        <Panel title="What it will do" caption="The plan, not a mockup">
          <ol className="flex flex-col gap-4">
            {demo.highlights.map((highlight, index) => (
              <li key={highlight} className="flex gap-3">
                <span className="mt-0.5 font-mono text-[10px] text-accent">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <p className="text-[12.5px] leading-relaxed text-muted">{highlight}</p>
              </li>
            ))}
          </ol>

          <div className="mt-6 border-t border-line pt-4">
            <p className="eyebrow">Commercial problem</p>
            <p className="mt-2 text-[12.5px] leading-relaxed text-muted">{demo.problem}</p>
          </div>

          <div className="mt-5 flex flex-wrap gap-1.5">
            {demo.tags.map((tag) => (
              <span key={tag} className="chip">
                {tag}
              </span>
            ))}
          </div>
        </Panel>

        <div className="flex flex-col gap-6">
          <Panel title="Why it isn’t live yet">
            <div className="flex items-start gap-3">
              <span className="flex size-7 shrink-0 items-center justify-center border border-line text-faint">
                <Lock className="size-3.5" aria-hidden="true" />
              </span>
              <p className="text-[12px] leading-relaxed text-muted">
                I ship these one at a time, each with the same depth: a real schema, server-side
                validation, convincing seeded data and a designed empty state. This one is scoped
                but not built — it is queued behind the four live demos.
              </p>
            </div>
            <p className="mt-4 border-t border-line pt-3 text-[11px] leading-relaxed text-faint">
              If it is the demo closest to your problem, say so when you get in touch. Build order
              is negotiable when there is a real project behind it.
            </p>
            <a href={HIRE_HREF} className="btn btn-outline mt-4 w-full">
              Talk about this one
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </a>
          </Panel>

          <div className="border border-line p-5">
            <p className="eyebrow">Remaining build order</p>
            <ol className="mt-3 flex flex-col gap-0.5">
              {others.map((candidate) => {
                const active = candidate.slug === demo.slug;

                return (
                  <li key={candidate.slug}>
                    <Link
                      href={`/demos/${candidate.slug}`}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-2.5 rounded-[2px] px-2 py-1.5 text-[11.5px] transition-colors ${
                        active
                          ? "bg-raised text-ink"
                          : "text-muted hover:bg-raised/60 hover:text-ink"
                      }`}
                    >
                      <span className="font-mono text-[9.5px] text-faint">
                        {String(candidate.index).padStart(2, "0")}
                      </span>
                      <span className="flex-1">{candidate.title}</span>
                      {active && (
                        <span className="text-[8.5px] uppercase tracking-[0.1em] text-accent">
                          Here
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
