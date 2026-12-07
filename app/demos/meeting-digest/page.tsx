import { CalendarDays, CheckCircle2, ShieldAlert, UserRound } from "lucide-react";
import { DemoHeader } from "@/components/ui/demo-header";
import { EmptyState } from "@/components/ui/empty-state";
import { getMeetingDigests, getMeetingStats } from "@/db/queries/meetings";
import { getDemo } from "@/lib/demos";
import { formatDate } from "@/lib/format";
import { MeetingWorkspace } from "./workspace";

export const metadata = { title: "Meeting Digest" };
export const dynamic = "force-dynamic";

export default function MeetingDigestPage() {
  const demo = getDemo("meeting-digest");
  const digests = getMeetingDigests();
  const stats = getMeetingStats();

  return (
    <div>
      <DemoHeader
        demo={demo!}
        description="Paste a call transcript or upload a text file. The digest pulls out decisions, commitments with owners and due dates, and risks — only where the transcript actually says them. No commitment is invented."
        actions={<span className="chip">Extractive · deterministic</span>}
        meta={[
          { label: "Saved digests", value: `${stats.meetings}` },
          { label: "Action items", value: `${stats.actions} across saved calls` },
          { label: "Risks flagged", value: `${stats.openRisks}` },
          { label: "Evidence", value: "Every action keeps its sentence" },
        ]}
      />

      <MeetingWorkspace />

      <section className="mt-6 panel">
        <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="font-display text-[18px] tracking-tight">Saved digests</h2>
            <p className="mt-1 text-[11px] text-faint">
              The original transcript is kept with every digest.
            </p>
          </div>
          <span className="chip">{digests.length}</span>
        </header>

        {digests.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={CalendarDays}
              title="No digests saved yet"
              description="Generate a digest above and save it to keep the summary, decisions and action items alongside the transcript."
            />
          </div>
        ) : (
          <div className="divide-y divide-line/60">
            {digests.map((digest) => (
              <article key={digest.id} className="px-5 py-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-[19px] leading-tight tracking-tight">
                      {digest.title}
                    </h3>
                    <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10.5px] text-faint">
                      <span>{formatDate(digest.meetingDate, "short")}</span>
                      <span>·</span>
                      <span>{digest.attendees.length} attendees</span>
                      <span>·</span>
                      <span>{digest.source === "seed" ? "seeded call" : digest.source}</span>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <span className="chip">{digest.decisions.length} decisions</span>
                    <span className="chip">{digest.actions.length} actions</span>
                    {digest.risks.length > 0 && <span className="chip">{digest.risks.length} risks</span>}
                  </div>
                </div>

                <p className="mt-3 max-w-4xl text-[12.5px] leading-relaxed text-muted">
                  {digest.summary}
                </p>

                <div className="mt-4 grid gap-4 lg:grid-cols-2">
                  <div>
                    <p className="eyebrow flex items-center gap-1.5">
                      <CheckCircle2 className="size-3 text-ok" aria-hidden="true" />
                      Decisions
                    </p>
                    {digest.decisions.length === 0 ? (
                      <p className="mt-1.5 text-[11px] text-faint">No explicit decisions recorded.</p>
                    ) : (
                      <ul className="mt-1.5 flex flex-col gap-1.5">
                        {digest.decisions.map((decision) => (
                          <li key={decision} className="flex gap-2 text-[11.5px] leading-relaxed text-muted">
                            <span className="mt-1.5 size-1 shrink-0 rounded-full bg-ok" aria-hidden="true" />
                            {decision}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div>
                    <p className="eyebrow flex items-center gap-1.5">
                      <ShieldAlert className="size-3 text-accent" aria-hidden="true" />
                      Risks
                    </p>
                    {digest.risks.length === 0 ? (
                      <p className="mt-1.5 text-[11px] text-faint">No risks called out in the transcript.</p>
                    ) : (
                      <ul className="mt-1.5 flex flex-col gap-1.5">
                        {digest.risks.map((risk) => (
                          <li key={risk} className="flex gap-2 text-[11.5px] leading-relaxed text-muted">
                            <span className="mt-1.5 size-1 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                            {risk}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {digest.actions.length > 0 && (
                  <div className="mt-4 border-t border-line pt-3">
                    <p className="eyebrow flex items-center gap-1.5">
                      <UserRound className="size-3 text-accent" aria-hidden="true" />
                      Action items
                    </p>
                    <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                      {digest.actions.map((action) => (
                        <li key={action.task} className="border border-line bg-canvas/40 px-3 py-2.5">
                          <p className="text-[11.5px] leading-relaxed text-ink">{action.task}</p>
                          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[9.5px] text-faint">
                            <span className="text-accent">{action.owner}</span>
                            <span>·</span>
                            <span>{action.due ?? "No date stated"}</span>
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <details className="mt-4 border-t border-line pt-3">
                  <summary className="cursor-pointer text-[10.5px] text-faint transition-colors hover:text-ink">
                    Read the original transcript
                  </summary>
                  <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap border border-line bg-canvas/40 px-3 py-3 font-sans text-[11px] leading-relaxed text-muted">
{digest.transcript}
                  </pre>
                </details>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
