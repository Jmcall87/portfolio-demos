"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Inbox as InboxIcon, RotateCw, Send, X } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { StatTile } from "@/components/ui/stat-tile";
import { StatusPill } from "@/components/ui/status-pill";
import { formatDate, relativeTime } from "@/lib/format";
import type {
  OutboxEntry,
  Ticket,
  TicketCategory,
  TicketMessage,
  TicketPriority,
  TicketStatus,
  TriageStats,
} from "@/lib/types";
import { assignAction, bulkStatusAction, sendReplyAction, setTicketStatusAction } from "./actions";
import { SlaCountdown } from "./sla-countdown";

const PRIORITY_META: Record<
  TicketPriority,
  { label: string; tone: "danger" | "accent" | "neutral" }
> = {
  urgent: { label: "Urgent", tone: "danger" },
  high: { label: "High", tone: "accent" },
  normal: { label: "Normal", tone: "neutral" },
  low: { label: "Low", tone: "neutral" },
};

const CATEGORIES: TicketCategory[] = [
  "Billing",
  "Bug report",
  "Account access",
  "Feature request",
  "Integration",
  "Delivery",
];

const STATUS_TABS: Array<{ value: "all" | TicketStatus; label: string }> = [
  { value: "all", label: "All" },
  { value: "open", label: "Open" },
  { value: "pending", label: "Pending" },
  { value: "resolved", label: "Resolved" },
];

function statusLabel(status: TicketStatus): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function priorityPill(priority: TicketPriority | null) {
  if (!priority) {
    return <StatusPill tone="neutral">Unclassified</StatusPill>;
  }

  const meta = PRIORITY_META[priority];
  return (
    <StatusPill tone={meta.tone} dot={priority === "urgent"}>
      {meta.label}
    </StatusPill>
  );
}

function statusTone(status: TicketStatus): "accent" | "neutral" | "positive" {
  if (status === "open") return "accent";
  if (status === "resolved") return "positive";
  return "neutral";
}

export function TriageInbox({
  tickets,
  threads,
  outbox,
  stats,
  provider,
}: {
  tickets: Ticket[];
  threads: Record<number, TicketMessage[]>;
  outbox: OutboxEntry[];
  stats: TriageStats;
  provider: { mode: "live" | "mock"; model: string };
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"queue" | "outbox">("queue");
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: "ok" | "error" | "info"; text: string } | null>(null);

  const [statusFilter, setStatusFilter] = useState<"all" | TicketStatus>("all");
  const [priorityFilter, setPriorityFilter] = useState<"all" | TicketPriority>("all");
  const [categoryFilter, setCategoryFilter] = useState<"all" | TicketCategory>("all");
  const [search, setSearch] = useState("");

  const selected = tickets.find((ticket) => ticket.id === selectedId) ?? null;

  useEffect(() => {
    setDraft(selected?.draftReply ?? "");
  }, [selectedId, selected?.draftReply]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return tickets.filter((ticket) => {
      if (statusFilter !== "all" && ticket.status !== statusFilter) return false;
      if (priorityFilter !== "all" && ticket.priority !== priorityFilter) return false;
      if (categoryFilter !== "all" && ticket.category !== categoryFilter) return false;

      if (query) {
        const haystack =
          `${ticket.reference} ${ticket.subject} ${ticket.body} ${ticket.customerName} ${ticket.company}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }

      return true;
    });
  }, [tickets, statusFilter, priorityFilter, categoryFilter, search]);

  const allVisibleSelected =
    filtered.length > 0 && filtered.every((ticket) => selectedIds.includes(ticket.id));

  function flash(tone: "ok" | "error" | "info", text: string) {
    setNotice({ tone, text });
  }

  function toggleSelect(id: number) {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  }

  function toggleAll() {
    if (allVisibleSelected) {
      setSelectedIds((current) =>
        current.filter((id) => !filtered.some((ticket) => ticket.id === id)),
      );
    } else {
      setSelectedIds((current) => Array.from(new Set([...current, ...filtered.map((t) => t.id)])));
    }
  }

  async function runTriage(ids: number[]) {
    if (busy || ids.length === 0) return;
    setBusy(true);

    try {
      const response = await fetch("/api/demos/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ticketIds: ids }),
      });
      const payload = (await response.json()) as {
        results?: unknown[];
        provider?: string;
        model?: string;
        error?: string;
        fallbackReason?: string;
      };

      if (!response.ok) throw new Error(payload.error ?? "Triage failed.");

      const count = payload.results?.length ?? ids.length;
      flash(
        "ok",
        `Classified and drafted ${count} ticket${count === 1 ? "" : "s"} with ${
          payload.provider === "openai" ? payload.model : "the deterministic classifier"
        }.`,
      );
      if (payload.fallbackReason) flash("info", payload.fallbackReason);
      setSelectedIds([]);
      router.refresh();
    } catch (caught) {
      flash("error", caught instanceof Error ? caught.message : "Triage failed.");
    } finally {
      setBusy(false);
    }
  }

  async function assignToMe(ids: number[]) {
    if (busy || ids.length === 0) return;
    setBusy(true);
    try {
      const result = await assignAction(ids, "Joshua Mcallister");
      flash("ok", `Assigned ${result.updated} ticket${result.updated === 1 ? "" : "s"} to you.`);
      setSelectedIds([]);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function markResolved(ids: number[], status: TicketStatus = "resolved") {
    if (busy || ids.length === 0) return;
    setBusy(true);
    try {
      const result = await bulkStatusAction(ids, status);
      flash(
        "ok",
        `${status === "resolved" ? "Resolved" : "Reopened"} ${result.updated} ticket${
          result.updated === 1 ? "" : "s"
        }.`,
      );
      setSelectedIds([]);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(id: number, status: TicketStatus) {
    if (busy) return;
    setBusy(true);
    try {
      const result = await setTicketStatusAction(id, status);
      if (!result.ok) {
        flash("error", result.error ?? "The ticket could not be updated.");
        return;
      }
      flash("ok", `Ticket marked ${status}.`);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function sendReply() {
    if (!selected || busy) return;
    setBusy(true);
    try {
      const result = await sendReplyAction(selected.id, draft);
      if (!result.ok) {
        flash("error", result.error ?? "The reply could not be sent.");
        return;
      }
      flash("ok", `Reply to ${selected.customerName} added to the mock outbox.`);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  const resetFilters = () => {
    setStatusFilter("all");
    setPriorityFilter("all");
    setCategoryFilter("all");
    setSearch("");
  };

  return (
    <div className="mt-8 flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-px border border-line bg-line lg:grid-cols-4">
        <StatTile
          label="Open"
          value={String(stats.open).padStart(2, "0")}
          note={`${stats.resolved} resolved · ${tickets.length} total`}
        />
        <StatTile
          label="Urgent"
          value={String(stats.urgent).padStart(2, "0")}
          note="Not resolved, flagged urgent"
          tone={stats.urgent > 0 ? "danger" : "default"}
        />
        <StatTile
          label="SLA breached"
          value={String(stats.breached).padStart(2, "0")}
          note="Open past first-response target"
          tone={stats.breached > 0 ? "danger" : "default"}
        />
        <StatTile
          label="Awaiting triage"
          value={String(stats.pendingAi).padStart(2, "0")}
          note="No classification yet"
          tone={stats.pendingAi > 0 ? "accent" : "default"}
        />
      </div>

      {notice && (
        <div
          role="status"
          className={`flex items-start gap-2 border px-4 py-2.5 text-[11.5px] leading-relaxed ${
            notice.tone === "error"
              ? "border-[#4a2c26] bg-[#1d1311] text-danger"
              : notice.tone === "ok"
                ? "border-[#2d4635] bg-[#111a14] text-ok"
                : "border-[#4a3a20] bg-[#17140e] text-accent"
          }`}
        >
          <Check className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
          {notice.text}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <Panel
          caption={`${filtered.length} of ${tickets.length} tickets · ${
            provider.mode === "live" ? "live model" : "deterministic mock"
          }`}
          action={
            <span className="chip">{provider.mode === "live" ? provider.model : "Mock triage"}</span>
          }
          bodyClassName="p-0"
        >
          <div className="flex items-center gap-1 border-b border-line px-4">
            <button
              type="button"
              aria-pressed={tab === "queue"}
              onClick={() => setTab("queue")}
              className={`-mb-px border-b px-2 py-3 text-[11.5px] transition-colors ${
                tab === "queue" ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"
              }`}
            >
              Queue <span className="ml-1 font-mono text-[9.5px] text-faint">{tickets.length}</span>
            </button>
            <button
              type="button"
              aria-pressed={tab === "outbox"}
              onClick={() => setTab("outbox")}
              className={`-mb-px border-b px-2 py-3 text-[11.5px] transition-colors ${
                tab === "outbox" ? "border-accent text-ink" : "border-transparent text-muted hover:text-ink"
              }`}
            >
              Outbox <span className="ml-1 font-mono text-[9.5px] text-faint">{outbox.length}</span>
            </button>
          </div>

          {tab === "queue" ? (
            <>
              <div className="flex flex-col gap-3 border-b border-line px-4 py-3 lg:flex-row lg:items-center">
                <div className="flex flex-1 items-center gap-2">
                  <label htmlFor="ticket-search" className="sr-only">
                    Search tickets
                  </label>
                  <input
                    id="ticket-search"
                    className="input h-8"
                    placeholder="Search subject, customer or reference…"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <label htmlFor="priority-filter" className="sr-only">
                    Filter by priority
                  </label>
                  <select
                    id="priority-filter"
                    className="input h-8 w-auto py-1 text-[11px]"
                    value={priorityFilter}
                    onChange={(event) =>
                      setPriorityFilter(event.target.value as "all" | TicketPriority)
                    }
                  >
                    <option value="all">All priorities</option>
                    {(["urgent", "high", "normal", "low"] as TicketPriority[]).map((priority) => (
                      <option key={priority} value={priority}>
                        {PRIORITY_META[priority].label}
                      </option>
                    ))}
                  </select>

                  <label htmlFor="category-filter" className="sr-only">
                    Filter by category
                  </label>
                  <select
                    id="category-filter"
                    className="input h-8 w-auto py-1 text-[11px]"
                    value={categoryFilter}
                    onChange={(event) =>
                      setCategoryFilter(event.target.value as "all" | TicketCategory)
                    }
                  >
                    <option value="all">All categories</option>
                    {CATEGORIES.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 border-b border-line px-4 py-2">
                {STATUS_TABS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={statusFilter === option.value}
                    onClick={() => setStatusFilter(option.value)}
                    className={`rounded-full border px-2.5 py-1 text-[10.5px] transition-colors ${
                      statusFilter === option.value
                        ? "border-accent/60 bg-[#17140e] text-accent"
                        : "border-line text-muted hover:text-ink"
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
                <span className="ml-auto text-[10px] text-faint">
                  {filtered.length} shown
                </span>
              </div>

              {selectedIds.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 border-b border-[#4a3a20] bg-[#17140e] px-4 py-2.5">
                  <span className="text-[11px] text-accent">{selectedIds.length} selected</span>
                  <button
                    type="button"
                    className="btn btn-outline h-7 px-2 text-[10px]"
                    onClick={() => assignToMe(selectedIds)}
                    disabled={busy}
                  >
                    Assign to me
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline h-7 px-2 text-[10px]"
                    onClick={() => runTriage(selectedIds)}
                    disabled={busy}
                  >
                    <RotateCw className="size-3" aria-hidden="true" />
                    Run AI triage
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline h-7 px-2 text-[10px]"
                    onClick={() => markResolved(selectedIds)}
                    disabled={busy}
                  >
                    Mark resolved
                  </button>
                  <button
                    type="button"
                    className="ml-auto text-[10px] text-faint underline underline-offset-2 hover:text-ink"
                    onClick={() => setSelectedIds([])}
                  >
                    Clear
                  </button>
                </div>
              )}

              {filtered.length === 0 ? (
                <div className="p-4">
                  <EmptyState
                    icon={InboxIcon}
                    title="No tickets match"
                    description="Nothing in the queue fits these filters. Try a different status, priority or search term."
                    action={
                      <button type="button" className="btn btn-outline h-7 text-[10.5px]" onClick={resetFilters}>
                        Reset filters
                      </button>
                    }
                  />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left">
                    <caption className="sr-only">Support ticket queue</caption>
                    <thead>
                      <tr className="border-b border-line">
                        <th scope="col" className="w-9 py-2.5 pl-4 pr-1">
                          <input
                            type="checkbox"
                            checked={allVisibleSelected}
                            onChange={toggleAll}
                            aria-label="Select all visible tickets"
                            className="size-3.5 accent-[#d7a55f]"
                          />
                        </th>
                        <th scope="col" className="eyebrow py-2.5 pr-3 font-semibold">
                          Ticket
                        </th>
                        <th scope="col" className="eyebrow hidden py-2.5 pr-3 font-semibold sm:table-cell">
                          Priority
                        </th>
                        <th scope="col" className="eyebrow py-2.5 pr-3 font-semibold">
                          First response
                        </th>
                        <th scope="col" className="eyebrow hidden py-2.5 pr-4 text-right font-semibold sm:table-cell">
                          AI
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((ticket) => {
                        const active = ticket.id === selectedId;
                        const isSelected = selectedIds.includes(ticket.id);
                        const thread = threads[ticket.id] ?? [];

                        return (
                          <tr
                            key={ticket.id}
                            className={`border-b border-line/60 transition-colors ${
                              active ? "bg-raised" : isSelected ? "bg-[#141410]" : "hover:bg-raised/40"
                            }`}
                          >
                            <td className="py-3 pl-4 pr-1 align-top">
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => toggleSelect(ticket.id)}
                                aria-label={`Select ${ticket.reference}`}
                                className="mt-0.5 size-3.5 accent-[#d7a55f]"
                              />
                            </td>
                            <td className="py-3 pr-3">
                              <button
                                type="button"
                                onClick={() => setSelectedId(active ? null : ticket.id)}
                                className="block w-full text-left"
                                aria-expanded={active}
                              >
                                <span className="flex items-center gap-2">
                                  <span className="font-mono text-[9.5px] text-faint">
                                    {ticket.reference}
                                  </span>
                                  <span className="text-[9px] uppercase tracking-[0.08em] text-faint">
                                    {ticket.channel}
                                  </span>
                                  {ticket.status !== "open" && (
                                    <span className="text-[9px] uppercase tracking-[0.08em] text-muted">
                                      · {statusLabel(ticket.status)}
                                    </span>
                                  )}
                                </span>
                                <span className="mt-1 block max-w-[26rem] truncate text-[12px] text-ink">
                                  {ticket.subject}
                                </span>
                                <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-faint">
                                  <span>{ticket.customerName}</span>
                                  <span aria-hidden="true">·</span>
                                  <span>{ticket.company}</span>
                                  {ticket.category && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span>{ticket.category}</span>
                                    </>
                                  )}
                                  {thread.length > 0 && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span>{thread.length} replies</span>
                                    </>
                                  )}
                                </span>
                              </button>
                              <div className="mt-1.5 sm:hidden">{priorityPill(ticket.priority)}</div>
                            </td>
                            <td className="hidden py-3 pr-3 align-top sm:table-cell">
                              {priorityPill(ticket.priority)}
                              {ticket.assignee && (
                                <p className="mt-1.5 text-[9px] text-faint">
                                  {ticket.assignee.split(" ")[0]}
                                </p>
                              )}
                            </td>
                            <td className="py-3 pr-3 align-top">
                              <span className="font-mono text-[10px]">
                                <SlaCountdown
                                  status={ticket.status}
                                  dueAt={ticket.slaDueAt}
                                  resolvedAt={ticket.resolvedAt}
                                />
                              </span>
                            </td>
                            <td className="hidden py-3 pr-4 text-right align-top sm:table-cell">
                              {ticket.aiState === "ready" ? (
                                <span
                                  className="inline-flex items-center gap-1 font-mono text-[9.5px] text-accent"
                                  title={`Confidence ${Math.round((ticket.confidence ?? 0) * 100)}%`}
                                >
                                  <span className="size-1.5 rounded-full bg-accent" aria-hidden="true" />
                                  AI
                                </span>
                              ) : (
                                <span className="font-mono text-[9.5px] text-faint" title="Not triaged yet">
                                  —
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          ) : outbox.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icon={Send}
                title="The outbox is empty"
                description="Replies you send from a ticket are stored here instead of being emailed, so the demo never contacts a real customer."
              />
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {outbox.map((entry) => (
                <li key={entry.id} className="px-4 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[11.5px] text-ink">{entry.subject}</p>
                      <p className="mt-0.5 truncate text-[9.5px] text-faint">
                        {entry.reference} · {entry.company} · to {entry.toEmail}
                      </p>
                    </div>
                    <span className="shrink-0 text-[9.5px] text-faint" title={formatDate(entry.sentAt)}>
                      {relativeTime(entry.sentAt)}
                    </span>
                  </div>
                  <details className="mt-2">
                    <summary className="cursor-pointer list-none text-[10px] text-muted hover:text-ink">
                      Read message
                    </summary>
                    <pre className="mt-2 whitespace-pre-wrap border-l border-line pl-3 font-sans text-[10.5px] leading-relaxed text-muted">
                      {entry.body}
                    </pre>
                  </details>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {selected ? (
          <aside
            className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-canvas xl:static xl:z-auto xl:max-h-[calc(100dvh-7rem)] xl:border xl:border-line xl:bg-surface"
            aria-label={`Ticket ${selected.reference}`}
          >
            <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-line bg-surface px-4 py-3">
              <div className="min-w-0">
                <p className="font-mono text-[9.5px] text-faint">{selected.reference}</p>
                <h2 className="mt-1 font-display text-[18px] leading-tight tracking-tight">
                  {selected.subject}
                </h2>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  <StatusPill tone={statusTone(selected.status)} dot>
                    {statusLabel(selected.status)}
                  </StatusPill>
                  {priorityPill(selected.priority)}
                  {selected.assignee && (
                    <span className="text-[9.5px] text-faint">
                      {selected.assignee === "Joshua Mcallister" ? "You" : selected.assignee}
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-ghost size-8 shrink-0 px-0 xl:hidden"
                onClick={() => setSelectedId(null)}
                aria-label="Close ticket"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-col gap-4 px-4 py-4">
              <div className="border border-line px-3 py-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-[11.5px] text-ink">
                    {selected.customerName} · {selected.company}
                  </p>
                  <span className="font-mono text-[9.5px] text-faint">
                    <SlaCountdown
                      status={selected.status}
                      dueAt={selected.slaDueAt}
                      resolvedAt={selected.resolvedAt}
                    />
                  </span>
                </div>
                <p className="mt-1 text-[9.5px] text-faint">
                  {selected.customerEmail} · {selected.channel} · opened{" "}
                  {relativeTime(selected.createdAt)}
                </p>
              </div>

              <div className="flex flex-col gap-2.5">
                <div className="border border-line bg-canvas px-3 py-2.5">
                  <p className="eyebrow">Customer · {relativeTime(selected.createdAt)}</p>
                  <p className="mt-2 whitespace-pre-wrap text-[11.5px] leading-relaxed text-muted">
                    {selected.body}
                  </p>
                </div>

                {(threads[selected.id] ?? []).map((message) => (
                  <div
                    key={message.id}
                    className={
                      message.author === "agent"
                        ? "border-l-2 border-accent/60 bg-[#14130f] px-3 py-2.5"
                        : "border border-line bg-canvas px-3 py-2.5"
                    }
                  >
                    <p className="eyebrow">
                      {message.author === "agent" ? "You" : "Customer"} ·{" "}
                      {relativeTime(message.createdAt)}
                    </p>
                    <p className="mt-2 whitespace-pre-wrap text-[11.5px] leading-relaxed text-muted">
                      {message.body}
                    </p>
                  </div>
                ))}
              </div>

              <div className="border border-line">
                <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
                  <p className="eyebrow">AI triage</p>
                  <button
                    type="button"
                    className="text-[10px] text-muted transition-colors hover:text-accent disabled:opacity-50"
                    disabled={busy}
                    onClick={() => runTriage([selected.id])}
                  >
                    {selected.aiState === "ready" ? "Re-run" : "Run triage"}
                  </button>
                </div>

                <div className="px-3 py-3">
                  {selected.aiState === "ready" && selected.category && selected.priority ? (
                    <div className="flex flex-col gap-2.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusPill tone="neutral">{selected.category}</StatusPill>
                        {priorityPill(selected.priority)}
                        <span className="ml-auto font-mono text-[9.5px] text-faint">
                          {Math.round((selected.confidence ?? 0) * 100)}% confident
                        </span>
                      </div>
                      <div
                        className="h-[2px] w-full bg-line"
                        role="progressbar"
                        aria-valuenow={Math.round((selected.confidence ?? 0) * 100)}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-label="Classification confidence"
                      >
                        <div
                          className="h-full bg-accent"
                          style={{ width: `${(selected.confidence ?? 0) * 100}%` }}
                        />
                      </div>
                      <p className="text-[10.5px] leading-relaxed text-faint">
                        {selected.rationale}
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col items-start gap-2">
                      <p className="text-[11px] leading-relaxed text-muted">
                        This ticket has not been classified yet. Run triage to get a category,
                        priority and a first draft.
                      </p>
                      <button
                        type="button"
                        className="btn btn-outline h-7 text-[10.5px]"
                        disabled={busy}
                        onClick={() => runTriage([selected.id])}
                      >
                        Run triage
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <label htmlFor="draft-reply" className="label mb-0">
                    Drafted reply
                  </label>
                  <span className="text-[9.5px] text-faint">{draft.length} chars</span>
                </div>
                <textarea
                  id="draft-reply"
                  className="input mt-1.5 min-h-[180px] resize-y text-[11.5px] leading-relaxed"
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  placeholder="Run triage to generate a first draft, or write your own."
                  disabled={busy}
                  aria-describedby="draft-hint"
                />
                <div className="mt-2 flex items-center justify-between gap-2">
                  <p id="draft-hint" className="text-[9.5px] leading-snug text-faint">
                    Sends to a local outbox table — never a real email.
                  </p>
                  <button
                    type="button"
                    className="btn btn-accent h-8 shrink-0"
                    disabled={busy || draft.trim().length < 20}
                    onClick={sendReply}
                  >
                    <Send className="size-3" aria-hidden="true" />
                    {busy ? "Sending…" : "Send reply"}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
                <button
                  type="button"
                  className="btn btn-outline h-7 text-[10.5px]"
                  disabled={busy}
                  onClick={() => assignToMe([selected.id])}
                >
                  {selected.assignee === "Joshua Mcallister" ? "Reassign to me" : "Assign to me"}
                </button>
                {selected.status === "resolved" ? (
                  <button
                    type="button"
                    className="btn btn-ghost h-7 text-[10.5px]"
                    disabled={busy}
                    onClick={() => changeStatus(selected.id, "open")}
                  >
                    Reopen ticket
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-ghost h-7 text-[10.5px]"
                    disabled={busy}
                    onClick={() => changeStatus(selected.id, "resolved")}
                  >
                    Mark resolved
                  </button>
                )}
                {selected.resolvedAt && (
                  <span className="ml-auto text-[9.5px] text-faint">
                    Resolved {relativeTime(selected.resolvedAt)}
                  </span>
                )}
              </div>
            </div>
          </aside>
        ) : (
          <aside className="panel hidden h-fit px-5 py-10 xl:flex">
            <EmptyState
              icon={InboxIcon}
              title="No ticket selected"
              description="Pick a ticket from the queue to read the thread, check the AI classification and send a reviewed reply."
              className="border-0 px-0"
            />
          </aside>
        )}
      </div>
    </div>
  );
}
