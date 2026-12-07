"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, CircleAlert, Loader2, Play, ShieldCheck } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { StatusPill } from "@/components/ui/status-pill";
import { classNames, formatCurrency, formatDateTime } from "@/lib/format";
import type {
  SyncDecision,
  SyncPair,
  SyncResolution,
  SyncRun,
  SyncStatus,
} from "@/lib/types";
import { resolvePairAction, runMatchingAction } from "./actions";

const STATUS_META: Record<SyncStatus, { label: string; tone: "neutral" | "positive" | "warning" | "danger" | "accent" }> = {
  matched: { label: "Matched", tone: "positive" },
  price_drift: { label: "Price drift", tone: "warning" },
  quantity_drift: { label: "Stock drift", tone: "warning" },
  missing_shop: { label: "Missing in shop", tone: "danger" },
  missing_accounting: { label: "Missing in accounting", tone: "danger" },
  duplicate: { label: "Duplicate", tone: "danger" },
};

const RESOLUTION_LABEL: Record<SyncResolution, string> = {
  shop: "Storefront accepted",
  accounting: "Accounting accepted",
  ignored: "Ignored",
};

type Filter = "open" | "all" | "matched" | "resolved";

const FILTERS: Array<{ key: Filter; label: string }> = [
  { key: "open", label: "Needs a decision" },
  { key: "all", label: "All records" },
  { key: "resolved", label: "Resolved" },
  { key: "matched", label: "Matched" },
];

export function SyncWorkspace({
  run,
  pairs,
  decisions,
  runs,
  counts,
}: {
  run: SyncRun | null;
  pairs: SyncPair[];
  decisions: SyncDecision[];
  runs: SyncRun[];
  counts: { shop: number; accounting: number };
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("open");
  const [busy, setBusy] = useState<number | "run" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);

  const visible = pairs.filter((pair) => {
    if (filter === "all") return true;
    if (filter === "matched") return pair.status === "matched";
    if (filter === "resolved") return Boolean(pair.resolution);
    return pair.status !== "matched" && !pair.resolution;
  });

  const open = pairs.filter((pair) => pair.status !== "matched" && !pair.resolution).length;
  const resolved = pairs.filter((pair) => pair.resolution).length;

  async function handleRun() {
    setBusy("run");
    setError(null);
    setStatus(null);

    try {
      const result = await runMatchingAction();
      if (!result.ok) {
        setError(result.error ?? "The run failed.");
        return;
      }
      setFilter("open");
      setStatus(`Run #${result.runId} completed across ${counts.shop + counts.accounting} records.`);
      router.refresh();
    } catch {
      setError("The matching run could not be started.");
    } finally {
      setBusy(null);
    }
  }

  async function handleResolve(pair: SyncPair, resolution: SyncResolution) {
    setBusy(pair.id);
    setError(null);

    try {
      const result = await resolvePairAction(pair.id, resolution);
      if (!result.ok) {
        setError(result.error ?? "The decision could not be saved.");
        return;
      }
      router.refresh();
    } catch {
      setError("The decision could not be saved.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mt-6 flex flex-col gap-6">
      <section className="panel">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <p className="eyebrow">Reconciliation</p>
            <h2 className="mt-1 font-display text-[20px] tracking-tight">
              {run ? `Run #${run.id}` : "No run yet"}
            </h2>
            <p className="mt-1 text-[11px] text-faint">
              Storefront {counts.shop} rows · accounting {counts.accounting} rows · matching is
              deterministic, so the same inputs produce the same pairs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="chip">{open} open</span>
            <span className="chip">{resolved} resolved</span>
            <button type="button" className="btn btn-accent" onClick={handleRun} disabled={busy !== null}>
              {busy === "run" ? (
                <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Play className="size-3.5" aria-hidden="true" />
              )}
              {busy === "run" ? "Matching…" : "Run matching"}
            </button>
          </div>
        </header>

        {run && (
          <div className="grid grid-cols-2 gap-px border-b border-line bg-line sm:grid-cols-4">
            {[
              { label: "Matched", value: run.matched },
              { label: "Mismatched", value: run.mismatched },
              { label: "Resolved", value: run.resolved },
              { label: "Duration", value: `${run.durationMs}ms` },
            ].map((stat) => (
              <div key={stat.label} className="bg-surface px-5 py-3">
                <p className="eyebrow">{stat.label}</p>
                <p className="mt-1 font-display text-[24px] leading-none">{stat.value}</p>
              </div>
            ))}
          </div>
        )}

        {(error || status) && (
          <p
            role="status"
            className={`border-b border-line px-5 py-2.5 text-[11px] ${
              error ? "text-danger" : "text-ok"
            }`}
          >
            {error ?? status}
          </p>
        )}

        <div className="flex flex-wrap gap-1.5 px-5 py-4">
          {FILTERS.map((option) => {
            const count =
              option.key === "all"
                ? pairs.length
                : option.key === "matched"
                  ? pairs.filter((pair) => pair.status === "matched").length
                  : option.key === "resolved"
                    ? resolved
                    : open;

            return (
              <button
                key={option.key}
                type="button"
                aria-pressed={filter === option.key}
                onClick={() => setFilter(option.key)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[10.5px] transition-colors ${
                  filter === option.key
                    ? "border-accent/60 bg-[#1a1712] text-accent"
                    : "border-line text-muted hover:border-line-strong hover:text-ink"
                }`}
              >
                {option.label}
                <span className="text-faint">{count}</span>
              </button>
            );
          })}
        </div>

        {visible.length === 0 ? (
          <div className="px-5 pb-5">
            <EmptyState
              icon={ShieldCheck}
              title={filter === "open" ? "Nothing left to decide" : "No records in this view"}
              description={
                filter === "open"
                  ? "Every mismatch in this run has a written resolution. Run matching again to compare the two systems afresh."
                  : "Change the filter or run a new matching pass."
              }
            />
          </div>
        ) : (
          <div className="border-t border-line">
            {visible.map((pair) => {
              const meta = STATUS_META[pair.status];
              const working = busy === pair.id;

              return (
                <div
                  key={pair.id}
                  className="border-b border-line/60 px-5 py-4 last:border-0 hover:bg-raised/25"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[10px] text-faint">{pair.sku}</span>
                        <StatusPill tone={meta.tone} dot>
                          {meta.label}
                        </StatusPill>
                        {pair.resolution && (
                          <StatusPill tone="positive">
                            <Check className="size-2.5" aria-hidden="true" />
                            {RESOLUTION_LABEL[pair.resolution]}
                          </StatusPill>
                        )}
                      </div>
                      <p className="mt-1.5 text-[12.5px] text-ink">{pair.name}</p>
                      <p className="mt-0.5 text-[10.5px] text-faint">{pair.detail}</p>
                    </div>

                    {!pair.resolution && pair.status !== "matched" && (
                      <div className="flex flex-wrap gap-1.5">
                        {pair.shopPriceCents !== null && (
                          <button
                            type="button"
                            className="btn btn-outline h-7 text-[10.5px]"
                            onClick={() => handleResolve(pair, "shop")}
                            disabled={working || busy !== null}
                          >
                            Use storefront
                          </button>
                        )}
                        {pair.accountingPriceCents !== null && (
                          <button
                            type="button"
                            className="btn btn-outline h-7 text-[10.5px]"
                            onClick={() => handleResolve(pair, "accounting")}
                            disabled={working || busy !== null}
                          >
                            Use accounting
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-ghost h-7 text-[10.5px]"
                          onClick={() => handleResolve(pair, "ignored")}
                          disabled={working || busy !== null}
                        >
                          {working ? "Saving…" : "Ignore"}
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-3 border-t border-line/50 pt-3 sm:grid-cols-4">
                    <div>
                      <p className="eyebrow">Shop price</p>
                      <p className="mt-1 font-mono text-[11px] text-ink">
                        {pair.shopPriceCents === null ? "—" : formatCurrency(pair.shopPriceCents)}
                      </p>
                    </div>
                    <div>
                      <p className="eyebrow">Accounting price</p>
                      <p className="mt-1 font-mono text-[11px] text-ink">
                        {pair.accountingPriceCents === null
                          ? "—"
                          : formatCurrency(pair.accountingPriceCents)}
                      </p>
                    </div>
                    <div>
                      <p className="eyebrow">Shop stock</p>
                      <p className="mt-1 font-mono text-[11px] text-ink">{pair.shopQty ?? "—"}</p>
                    </div>
                    <div>
                      <p className="eyebrow">Accounting stock</p>
                      <p className="mt-1 font-mono text-[11px] text-ink">
                        {pair.accountingQty ?? "—"}
                      </p>
                    </div>
                  </div>

                  {pair.note && (
                    <p className="mt-2 text-[10.5px] text-muted">Note: {pair.note}</p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <Panel
          title="Run history"
          caption="Every matching pass is kept as a snapshot, so the counts can be compared later."
          bodyClassName="p-0"
          action={<span className="chip">{runs.length} runs</span>}
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] border-collapse text-left text-[11px]">
              <thead>
                <tr className="border-b border-line text-faint">
                  <th scope="col" className="eyebrow px-4 py-2.5 font-semibold">Run</th>
                  <th scope="col" className="eyebrow px-3 py-2.5 font-semibold">Started</th>
                  <th scope="col" className="eyebrow px-3 py-2.5 text-right font-semibold">Matched</th>
                  <th scope="col" className="eyebrow px-3 py-2.5 text-right font-semibold">Issues</th>
                  <th scope="col" className="eyebrow px-4 py-2.5 text-right font-semibold">Resolved</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((item) => (
                  <tr key={item.id} className="border-b border-line/60 last:border-0">
                    <td className="px-4 py-2.5 font-mono text-[10px] text-ink">#{item.id}</td>
                    <td className="px-3 py-2.5 text-muted">{formatDateTime(item.startedAt)}</td>
                    <td className="px-3 py-2.5 text-right text-ok">{item.matched}</td>
                    <td className="px-3 py-2.5 text-right text-accent">{item.mismatched}</td>
                    <td className="px-4 py-2.5 text-right text-muted">
                      {item.resolved}/{item.mismatched}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel
          title="Decision log"
          caption="Resolutions for the current run, newest first."
          bodyClassName="p-0"
          action={<span className="chip">{decisions.length}</span>}
        >
          {decisions.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={CircleAlert}
                title="No decisions yet"
                description="Resolve a mismatch above and the action, SKU and timestamp land here."
              />
            </div>
          ) : (
            <ul className="divide-y divide-line/60">
              {decisions.map((decision) => (
                <li key={decision.id} className="flex items-start justify-between gap-4 px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-[11.5px] text-ink">{decision.action}</p>
                    <p className="mt-0.5 font-mono text-[10px] text-faint">{decision.sku}</p>
                  </div>
                  <span className="shrink-0 text-[10px] text-faint">
                    {formatDateTime(decision.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  );
}
