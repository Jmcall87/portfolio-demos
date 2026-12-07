"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, RotateCcw, Send, ShieldAlert, ShieldCheck, Terminal } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusPill } from "@/components/ui/status-pill";
import { classNames, formatDateTime } from "@/lib/format";
import type { WebhookEvent } from "@/lib/types";
import { sendTestEventAction } from "./actions";

function pretty(value: string): string {
  try {
    return JSON.stringify(JSON.parse(value), null, 2);
  } catch {
    return value;
  }
}

function signatureBadge(event: WebhookEvent) {
  if (event.signatureValid === true) {
    return (
      <StatusPill tone="positive">
        <ShieldCheck className="size-2.5" aria-hidden="true" />
        Valid
      </StatusPill>
    );
  }
  if (event.signatureValid === false) {
    return (
      <StatusPill tone="danger">
        <ShieldAlert className="size-2.5" aria-hidden="true" />
        Mismatch
      </StatusPill>
    );
  }
  return <StatusPill tone="neutral">Unsigned</StatusPill>;
}

export function WebhookInspector({
  events,
  secret,
  sampleCurl,
}: {
  events: WebhookEvent[];
  secret: string;
  sampleCurl: string;
}) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<number | null>(events[0]?.id ?? null);
  const [filter, setFilter] = useState<"all" | "invalid">("all");
  const [busy, setBusy] = useState<"test" | "replay" | null>(null);
  const [status, setStatus] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const visible = filter === "invalid" ? events.filter((event) => event.signatureValid === false) : events;
  const selected = visible.find((event) => event.id === selectedId) ?? visible[0] ?? null;

  async function handleTest() {
    setBusy("test");
    setStatus(null);

    try {
      const result = await sendTestEventAction();
      if (!result.ok || !result.id) {
        setStatus({ tone: "error", text: result.error ?? "The test event could not be sent." });
        return;
      }
      setSelectedId(result.id);
      setFilter("all");
      setStatus({ tone: "ok", text: "Signed test event received and stored." });
      router.refresh();
    } catch {
      setStatus({ tone: "error", text: "The test event could not be sent." });
    } finally {
      setBusy(null);
    }
  }

  async function handleReplay() {
    if (!selected) return;
    setBusy("replay");
    setStatus(null);

    try {
      const response = await fetch(`/api/demos/webhook-inspector/${selected.id}/replay`, {
        method: "POST",
      });
      const payload = (await response.json()) as {
        replayed?: boolean;
        event?: { id: number; replayCount: number };
        error?: string;
      };

      if (!response.ok || !payload.replayed || !payload.event) {
        setStatus({ tone: "error", text: payload.error ?? "The replay failed." });
        return;
      }

      setSelectedId(payload.event.id);
      setFilter("all");
      setStatus({
        tone: "ok",
        text: `Replayed ${selected.eventId}. The copy is stored as a new event (replay ${payload.event.replayCount}).`,
      });
      router.refresh();
    } catch {
      setStatus({ tone: "error", text: "The replay failed." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mt-6 flex flex-col gap-6">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)]">
        <section className="panel flex min-w-0 flex-col">
          <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3.5">
            <div>
              <h2 className="font-display text-[17px] tracking-tight">Received events</h2>
              <p className="mt-0.5 text-[10.5px] text-faint">Newest first · {events.length} stored</p>
            </div>
            <button
              type="button"
              className="btn btn-accent h-7 text-[10.5px]"
              onClick={handleTest}
              disabled={busy !== null}
            >
              {busy === "test" ? (
                <Loader2 className="size-3 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="size-3" aria-hidden="true" />
              )}
              Send test event
            </button>
          </header>

          <div className="flex items-center gap-1.5 border-b border-line px-4 py-2.5">
            {(["all", "invalid"] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={filter === option}
                onClick={() => setFilter(option)}
                className={`rounded-full border px-2.5 py-1 text-[10px] transition-colors ${
                  filter === option
                    ? "border-accent/60 bg-[#1a1712] text-accent"
                    : "border-line text-muted hover:text-ink"
                }`}
              >
                {option === "all" ? "All events" : "Bad signatures"}
              </button>
            ))}
          </div>

          {visible.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={ShieldAlert}
                title="No events in this view"
                description="Send a signed test event, or call the capture endpoint with curl. Invalid signatures are kept so they can be debugged."
              />
            </div>
          ) : (
            <ul className="max-h-[560px] divide-y divide-line/60 overflow-y-auto">
              {visible.map((event) => {
                const active = selected?.id === event.id;
                return (
                  <li key={event.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(event.id)}
                      aria-current={active ? "true" : undefined}
                      className={classNames(
                        "w-full px-4 py-3 text-left transition-colors",
                        active ? "bg-raised" : "hover:bg-raised/50",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="min-w-0 truncate font-mono text-[10.5px] text-ink">
                          {event.eventId}
                        </span>
                        {signatureBadge(event)}
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[9.5px] text-faint">
                        <span className="font-mono uppercase">{event.method}</span>
                        <span>{event.sizeBytes.toLocaleString()} B</span>
                        <span>{formatDateTime(event.receivedAt)}</span>
                        {event.source !== "seed" && (
                          <span className="text-accent">{event.source}</span>
                        )}
                        {event.replayCount > 0 && <span>replay ×{event.replayCount}</span>}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="panel min-w-0">
          {!selected ? (
            <div className="p-5">
              <EmptyState
                icon={Terminal}
                title="Select an event"
                description="Choose a received payload to inspect its JSON, headers and signature result."
              />
            </div>
          ) : (
            <>
              <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
                <div className="min-w-0">
                  <p className="eyebrow">Event detail</p>
                  <h2 className="mt-1 truncate font-mono text-[13px] tracking-tight text-ink">
                    {selected.eventId}
                  </h2>
                  <p className="mt-1 text-[10.5px] text-faint">
                    {selected.method} {selected.path} · {selected.contentType} ·{" "}
                    {selected.sizeBytes.toLocaleString()} bytes
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {signatureBadge(selected)}
                  <button
                    type="button"
                    className="btn btn-outline h-8 text-[11px]"
                    onClick={handleReplay}
                    disabled={busy !== null}
                  >
                    {busy === "replay" ? (
                      <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                    ) : (
                      <RotateCcw className="size-3" aria-hidden="true" />
                    )}
                    Replay
                  </button>
                </div>
              </header>

              {status && (
                <p
                  role="status"
                  className={classNames(
                    "border-b border-line px-5 py-2.5 text-[11px]",
                    status.tone === "error" ? "text-danger" : "text-ok",
                  )}
                >
                  {status.text}
                </p>
              )}

              <div className="px-5 py-5">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="font-display text-[15px] tracking-tight">Payload</h3>
                  <span className="text-[9.5px] text-faint">
                    received {formatDateTime(selected.receivedAt)}
                  </span>
                </div>
                <pre className="mt-2 max-h-[300px] overflow-auto border border-line bg-canvas/60 px-3 py-3 font-mono text-[10.5px] leading-relaxed text-muted">
{pretty(selected.body)}
                </pre>

                <div className="mt-5 border-t border-line pt-4">
                  <h3 className="font-display text-[15px] tracking-tight">Signature</h3>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {selected.signatureValid === true ? (
                      <StatusPill tone="positive">
                        <Check className="size-2.5" aria-hidden="true" />
                        HMAC matches
                      </StatusPill>
                    ) : selected.signatureValid === false ? (
                      <StatusPill tone="danger">HMAC does not match</StatusPill>
                    ) : (
                      <StatusPill tone="neutral">No x-signature header</StatusPill>
                    )}
                    <span className="text-[10px] text-faint">
                      {selected.signature ? `${selected.signature.length} characters` : "missing"}
                    </span>
                  </div>
                  <p className="mt-2 break-all font-mono text-[10px] leading-relaxed text-muted">
                    {selected.signature || "—"}
                  </p>
                  <p className="mt-2 text-[10.5px] leading-relaxed text-faint">
                    {selected.signatureValid === false
                      ? "The signature is an HMAC of the raw request body with the demo secret. A changed byte, a re-serialised JSON body, or the wrong secret all produce this result. The event is still stored so the mismatch can be investigated."
                      : "Verified with HMAC-SHA256 over the raw body and the x-signature header. The comparison is constant-time on the server."}
                  </p>
                  <div className="mt-3 grid gap-2 sm:grid-cols-[7rem_minmax(0,1fr)] sm:items-center">
                    <span className="eyebrow">Demo secret</span>
                    <code className="break-all border border-line bg-canvas/60 px-2 py-1.5 font-mono text-[10px] text-muted">
                      {secret}
                    </code>
                  </div>
                </div>

                <div className="mt-5 border-t border-line pt-4">
                  <h3 className="font-display text-[15px] tracking-tight">Headers</h3>
                  <div className="mt-2 max-h-[190px] overflow-auto border border-line">
                    <table className="w-full border-collapse text-left text-[10px]">
                      <tbody>
                        {Object.entries(selected.headers).map(([key, value]) => (
                          <tr key={key} className="border-b border-line/50 last:border-0">
                            <th scope="row" className="w-36 break-all px-2.5 py-1.5 font-mono font-normal text-faint">
                              {key}
                            </th>
                            <td className="break-all px-2.5 py-1.5 font-mono text-muted">{value}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      <section className="panel">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
          <div>
            <h2 className="font-display text-[18px] tracking-tight">Send an event from your terminal</h2>
            <p className="mt-1 text-[11px] text-faint">
              The endpoint accepts any JSON body; this example is signed with the demo secret.
            </p>
          </div>
          <span className="chip">POST · 202 accepted</span>
        </header>
        <pre className="overflow-x-auto px-5 py-4 font-mono text-[10.5px] leading-relaxed text-muted">
{sampleCurl}
        </pre>
      </section>
    </div>
  );
}
