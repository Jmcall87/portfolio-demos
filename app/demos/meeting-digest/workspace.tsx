"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Check, FileText, Loader2, Save, Sparkles, Upload } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { classNames, formatDate } from "@/lib/format";
import type { DigestDraft } from "@/lib/types";
import { saveMeetingDigestAction } from "./actions";

const SAMPLE_TRANSCRIPT = `Dana Whitfield: Thanks for joining. I want to close out the billing sync plan and the AP handover before Friday.
Joshua Mcallister: The retry queue is in staging. The reconciliation report still produces duplicate rows on partial refunds, so I would not call it done.
Dana Whitfield: We agreed to move the billing sync milestone to 16 January instead of trying to force it into December.
Joshua Mcallister: That works. I will confirm the revised milestone dates in the portal today.
Dana Whitfield: I will send the AP reconciliation spreadsheet by Friday so you can test against real refunds.
Dana Whitfield: The Stripe sandbox is still rate-limited, which is a risk to a full end-to-end run before cutover.
Joshua Mcallister: We can run the end-to-end test against the mock ledger instead, because it exercises the same retry path.
Dana Whitfield: Good. Action: Priya to update the AP runbook with the new refund process by end of next week.
Joshua Mcallister: I will add the duplicate-row check to the release checklist.
Dana Whitfield: One more decision — we are going with monthly reconciliation reports rather than weekly, since AP closes monthly.
Joshua Mcallister: Understood. I will keep the weekly job in staging for testing.`;

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function MeetingWorkspace() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [meetingDate, setMeetingDate] = useState(today());
  const [transcript, setTranscript] = useState("");
  const [source, setSource] = useState<"paste" | "upload">("paste");
  const [draft, setDraft] = useState<DigestDraft | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<{ tone: "ok" | "error" | "info"; text: string } | null>(null);

  function updateTranscript(value: string, nextSource: "paste" | "upload" = source) {
    setTranscript(value);
    setSource(nextSource);
    setDraft(null);
    setStatus(null);
    setErrors({});
  }

  async function handleAnalyze(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors({});
    setStatus(null);

    if (transcript.trim().length < 200) {
      setStatus({ tone: "error", text: "Paste at least a few paragraphs of transcript." });
      return;
    }

    setAnalyzing(true);

    try {
      const response = await fetch("/api/demos/meeting-digest", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ transcript }),
      });
      const payload = (await response.json()) as { draft?: DigestDraft; error?: string };

      if (!response.ok || !payload.draft) {
        throw new Error(payload.error ?? "The transcript could not be read.");
      }

      setDraft(payload.draft);
      setStatus({
        tone: "info",
        text: "Digest generated from the transcript. Review it before saving.",
      });
    } catch (caught) {
      setStatus({
        tone: "error",
        text: caught instanceof Error ? caught.message : "The transcript could not be read.",
      });
    } finally {
      setAnalyzing(false);
    }
  }

  async function handleSave() {
    if (!draft) return;
    setSaving(true);
    setErrors({});
    setStatus(null);

    try {
      const result = await saveMeetingDigestAction({
        title,
        meetingDate,
        transcript,
        source,
      });

      if (!result.ok) {
        setErrors(result.errors);
        setStatus({
          tone: "error",
          text: result.errors.form ?? "Check the meeting title and date before saving.",
        });
        return;
      }

      setStatus({ tone: "ok", text: "Digest saved with its transcript. It is now in the history below." });
      router.refresh();
    } catch {
      setStatus({ tone: "error", text: "The digest could not be saved." });
    } finally {
      setSaving(false);
    }
  }

  const wordCount = transcript.split(/\s+/).filter(Boolean).length;

  return (
    <div className="mt-6 flex flex-col gap-6">
      <section className="panel">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <p className="eyebrow">Transcript intake</p>
            <h2 className="mt-1 font-display text-[18px] tracking-tight">New digest</h2>
            <p className="mt-1 text-[11px] text-faint">
              Extractive by design: every decision, action and risk is traceable to a sentence.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost h-8 text-[10.5px]"
            onClick={() => updateTranscript(SAMPLE_TRANSCRIPT)}
          >
            Use a sample transcript
          </button>
        </header>

        <form onSubmit={handleAnalyze} className="px-5 py-5">
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_10rem]">
            <div>
              <label htmlFor="meeting-title" className="label">
                Meeting title
              </label>
              <input
                id="meeting-title"
                className="input"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Meridian portal — sprint review"
                maxLength={120}
                aria-invalid={errors.title ? "true" : undefined}
              />
              {errors.title && <p className="mt-1 text-[10px] text-danger">{errors.title}</p>}
            </div>

            <div>
              <label htmlFor="meeting-date" className="label">
                Meeting date
              </label>
              <input
                id="meeting-date"
                type="date"
                className="input"
                value={meetingDate}
                onChange={(event) => setMeetingDate(event.target.value)}
                aria-invalid={errors.meetingDate ? "true" : undefined}
              />
              {errors.meetingDate && (
                <p className="mt-1 text-[10px] text-danger">{errors.meetingDate}</p>
              )}
            </div>
          </div>

          <div className="mt-4">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="transcript" className="label mb-0">
                Transcript
              </label>
              <div className="flex items-center gap-3">
                <span className="text-[9.5px] text-faint">{wordCount} words · {transcript.length}/60,000</span>
                <input
                  ref={fileRef}
                  id="meeting-file"
                  type="file"
                  accept=".txt,.vtt,.md,text/plain"
                  className="sr-only"
                  onChange={async (event) => {
                    const file = event.target.files?.[0];
                    if (!file) return;
                    if (file.size > 500_000) {
                      setStatus({ tone: "error", text: "That file is over 500 KB." });
                      return;
                    }
                    const content = await file.text();
                    updateTranscript(content, "upload");
                    if (!title) setTitle(file.name.replace(/\.[^.]+$/, ""));
                  }}
                />
                <button
                  type="button"
                  className="flex items-center gap-1 text-[10px] text-accent transition-colors hover:text-accent-strong"
                  onClick={() => fileRef.current?.click()}
                >
                  <Upload className="size-3" aria-hidden="true" />
                  Upload .txt / .vtt
                </button>
              </div>
            </div>
            <textarea
              id="transcript"
              className="input min-h-[220px] resize-y font-mono text-[11px] leading-relaxed"
              value={transcript}
              onChange={(event) => updateTranscript(event.target.value)}
              placeholder={"Dana Whitfield: Thanks for joining…\nJoshua Mcallister: The retry queue is in staging…"}
              maxLength={60_000}
            />
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="submit" className="btn btn-accent" disabled={analyzing}>
              {analyzing ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="size-3.5" aria-hidden="true" />
              )}
              {analyzing ? "Reading transcript…" : "Generate digest"}
            </button>
            <span className="text-[10px] text-faint">
              {source === "upload" ? "Uploaded transcript" : "Pasted transcript"} · nothing saved until
              you confirm.
            </span>
          </div>

          {status && (
            <p
              role="status"
              className={classNames(
                "mt-3 border px-3 py-2 text-[11px] leading-relaxed",
                status.tone === "error"
                  ? "border-[#4a2c26] bg-[#1d1311] text-danger"
                  : status.tone === "ok"
                    ? "border-[#2d4635] bg-[#111a14] text-ok"
                    : "border-[#4a3a20] bg-[#17140e] text-accent",
              )}
            >
              {status.text}
            </p>
          )}
        </form>
      </section>

      {!draft ? (
        <EmptyState
          icon={FileText}
          title="No digest yet"
          description="Paste a transcript or upload one, then generate a digest. With no explicit commitments in the text, the action list stays empty rather than inventing work."
        />
      ) : (
        <section className="panel">
          <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <p className="eyebrow">Review</p>
              <h2 className="mt-1 font-display text-[19px] tracking-tight">
                {draft.actions.length} action items · {draft.decisions.length} decisions
              </h2>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10.5px] text-faint">
                <CalendarDays className="size-3" aria-hidden="true" />
                {meetingDate ? formatDate(`${meetingDate}T12:00:00Z`, "short") : "No date"}
                <span>·</span>
                <span>{draft.wordCount.toLocaleString()} words read</span>
                <span>·</span>
                <span>{draft.attendees.length} speakers detected</span>
              </p>
            </div>
            <button type="button" className="btn btn-accent" onClick={handleSave} disabled={saving}>
              <Save className="size-3.5" aria-hidden="true" />
              {saving ? "Saving…" : "Save digest"}
            </button>
          </header>

          <div className="px-5 py-5">
            <div>
              <p className="eyebrow">One-paragraph recap</p>
              <p className="mt-2 max-w-4xl text-[13px] leading-relaxed text-muted">{draft.summary}</p>
            </div>

            <div className="mt-5 grid gap-2 sm:grid-cols-4">
              {[
                { label: "Decisions", value: draft.decisions.length },
                { label: "Actions", value: draft.actions.length },
                { label: "Risks", value: draft.risks.length },
                { label: "Attendees", value: draft.attendees.length },
              ].map((stat) => (
                <div key={stat.label} className="border border-line bg-canvas/40 px-3 py-2.5">
                  <p className="eyebrow">{stat.label}</p>
                  <p className="mt-1 font-display text-[22px] leading-none">{stat.value}</p>
                </div>
              ))}
            </div>

            <div className="mt-6 grid gap-6 lg:grid-cols-2">
              <div>
                <h3 className="font-display text-[16px] tracking-tight">Decisions</h3>
                {draft.decisions.length === 0 ? (
                  <p className="mt-2 border border-dashed border-line px-3 py-3 text-[11px] leading-relaxed text-faint">
                    No explicit decisions were found. The digest does not turn discussion into a
                    decision.
                  </p>
                ) : (
                  <ul className="mt-2 flex flex-col gap-2">
                    {draft.decisions.map((decision) => (
                      <li key={decision} className="flex gap-2 text-[11.5px] leading-relaxed text-muted">
                        <Check className="mt-0.5 size-3 shrink-0 text-ok" aria-hidden="true" />
                        {decision}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div>
                <h3 className="font-display text-[16px] tracking-tight">Risks</h3>
                {draft.risks.length === 0 ? (
                  <p className="mt-2 border border-dashed border-line px-3 py-3 text-[11px] leading-relaxed text-faint">
                    No risks were called out by name in this transcript.
                  </p>
                ) : (
                  <ul className="mt-2 flex flex-col gap-2">
                    {draft.risks.map((risk) => (
                      <li key={risk} className="flex gap-2 text-[11.5px] leading-relaxed text-muted">
                        <span className="mt-1.5 size-1 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                        {risk}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            <div className="mt-6 border-t border-line pt-4">
              <h3 className="font-display text-[16px] tracking-tight">Action items</h3>
              {draft.actions.length === 0 ? (
                <EmptyState
                  icon={FileText}
                  title="No explicit action items"
                  description="Nobody made a clear commitment with an owner in this transcript, so the extractor leaves the list empty rather than inventing one."
                  className="mt-2"
                />
              ) : (
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {draft.actions.map((action) => (
                    <div key={action.task} className="border border-line bg-canvas/40 px-3 py-3">
                      <p className="text-[12px] leading-relaxed text-ink">{action.task}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[9.5px] text-faint">
                        <span className="rounded-full border border-[#4a3a20] px-1.5 py-0.5 text-accent">
                          {action.owner}
                        </span>
                        <span>{action.due ?? "No date stated"}</span>
                      </div>
                      <p className="mt-2 border-t border-line/60 pt-2 text-[9.5px] leading-relaxed text-faint">
                        “{action.evidence}”
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {errors.form && <p className="mt-4 text-[11px] text-danger">{errors.form}</p>}
          </div>
        </section>
      )}
    </div>
  );
}
