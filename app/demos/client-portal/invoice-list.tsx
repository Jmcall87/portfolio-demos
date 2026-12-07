"use client";

import { Fragment, useState } from "react";
import { Receipt } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusPill } from "@/components/ui/status-pill";
import { formatCurrency, formatDate, formatQuantity, invoiceState } from "@/lib/format";
import type { InvoiceState, InvoiceWithLines } from "@/lib/types";

type Tone = "neutral" | "positive" | "warning" | "danger" | "accent";

function stateMeta(invoice: InvoiceWithLines): { label: string; tone: Tone; note: string } {
  const state: InvoiceState = invoiceState(invoice.status, invoice.dueAt);

  if (state === "paid") {
    return {
      label: "Paid",
      tone: "positive",
      note: invoice.paidAt ? `Settled ${formatDate(invoice.paidAt)}` : "Settled",
    };
  }

  if (state === "overdue") {
    const days = Math.max(
      0,
      Math.round((Date.now() - new Date(invoice.dueAt).getTime()) / 86_400_000),
    );
    return {
      label: "Overdue",
      tone: "danger",
      note: `Was due ${formatDate(invoice.dueAt)} · ${days} ${days === 1 ? "day" : "days"} late`,
    };
  }

  if (state === "sent") {
    return {
      label: "Sent",
      tone: "accent",
      note: `Due ${formatDate(invoice.dueAt)}`,
    };
  }

  return { label: "Draft", tone: "neutral", note: "Not sent to the client yet" };
}

export function InvoiceList({ invoices }: { invoices: InvoiceWithLines[] }) {
  const [openId, setOpenId] = useState<number | null>(null);

  if (invoices.length === 0) {
    return (
      <EmptyState
        icon={Receipt}
        title="No invoices yet"
        description="Invoices appear here as soon as the first milestone is accepted. Sent, paid and overdue states are derived from the due date."
      />
    );
  }

  return (
    <div>
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">Invoices for this account</caption>
        <thead>
          <tr className="border-b border-line">
            <th scope="col" className="eyebrow py-2.5 pr-3 font-semibold">
              Invoice
            </th>
            <th scope="col" className="eyebrow hidden py-2.5 pr-3 font-semibold sm:table-cell">
              Issued
            </th>
            <th scope="col" className="eyebrow hidden py-2.5 pr-3 font-semibold md:table-cell">
              Due
            </th>
            <th scope="col" className="eyebrow py-2.5 pr-3 text-right font-semibold">
              Amount
            </th>
            <th scope="col" className="eyebrow py-2.5 text-right font-semibold">
              Status
            </th>
          </tr>
        </thead>
        <tbody>
          {invoices.map((invoice) => {
            const meta = stateMeta(invoice);
            const isOpen = invoice.id === openId;

            return (
              <Fragment key={invoice.id}>
                <tr
                  className={`border-b border-line/60 transition-colors ${
                    isOpen ? "bg-raised" : "hover:bg-raised/40"
                  }`}
                >
                  <td className="py-3 pr-3">
                    <button
                      type="button"
                      onClick={() => setOpenId(isOpen ? null : invoice.id)}
                      aria-expanded={isOpen}
                      aria-controls={`invoice-detail-${invoice.id}`}
                      className="text-left font-mono text-[11.5px] text-ink transition-colors hover:text-accent"
                    >
                      {invoice.number}
                    </button>
                    <p className="mt-0.5 max-w-[14rem] truncate text-[10.5px] text-faint">
                      {invoice.projectName ?? "General"}
                    </p>
                  </td>
                  <td className="hidden py-3 pr-3 text-[11.5px] text-muted sm:table-cell">
                    {formatDate(invoice.issuedAt, "short")}
                  </td>
                  <td className="hidden py-3 pr-3 text-[11.5px] text-muted md:table-cell">
                    {formatDate(invoice.dueAt, "short")}
                  </td>
                  <td className="py-3 pr-3 text-right font-mono text-[11.5px] text-ink">
                    {formatCurrency(invoice.totalCents)}
                  </td>
                  <td className="py-3 text-right">
                    <StatusPill tone={meta.tone} dot>
                      {meta.label}
                    </StatusPill>
                  </td>
                </tr>

                {isOpen && (
                  <tr id={`invoice-detail-${invoice.id}`} className="border-b border-line/60">
                    <td colSpan={5} className="bg-surface px-4 py-4 sm:px-5">
                      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_15rem]">
                        <div>
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <h3 className="font-display text-[19px] tracking-tight">
                              {invoice.number}
                            </h3>
                            <p className="text-[11px] text-faint">{meta.note}</p>
                          </div>
                          <p className="mt-1 max-w-lg text-[11.5px] leading-relaxed text-muted">
                            {invoice.memo}
                          </p>

                          <table className="mt-4 w-full text-left text-[11.5px]">
                            <thead>
                              <tr className="border-b border-line text-faint">
                                <th scope="col" className="py-1.5 font-normal">
                                  Description
                                </th>
                                <th scope="col" className="py-1.5 text-right font-normal">
                                  Qty
                                </th>
                                <th scope="col" className="hidden py-1.5 text-right font-normal sm:table-cell">
                                  Unit
                                </th>
                                <th scope="col" className="py-1.5 text-right font-normal">
                                  Total
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {invoice.lines.map((line) => (
                                <tr key={line.id} className="border-b border-line/50">
                                  <td className="py-2 pr-3 text-muted">{line.description}</td>
                                  <td className="py-2 pl-3 text-right font-mono text-faint">
                                    {formatQuantity(line.quantity)}
                                  </td>
                                  <td className="hidden py-2 pl-3 text-right font-mono text-faint sm:table-cell">
                                    {formatCurrency(line.unitCents)}
                                  </td>
                                  <td className="py-2 pl-3 text-right font-mono text-ink">
                                    {formatCurrency(Math.round(line.quantity * line.unitCents))}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>

                          <div className="mt-3 flex items-center justify-between border-t border-line pt-3">
                            <span className="text-[11px] uppercase tracking-[0.08em] text-faint">
                              Total due
                            </span>
                            <span className="font-display text-[20px] text-ink">
                              {formatCurrency(invoice.totalCents)}
                            </span>
                          </div>
                        </div>

                        <dl className="space-y-3 border-t border-line pt-4 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
                          <div>
                            <dt className="eyebrow">Issued</dt>
                            <dd className="mt-1 text-[11.5px] text-ink">
                              {formatDate(invoice.issuedAt)}
                            </dd>
                          </div>
                          <div>
                            <dt className="eyebrow">Payment due</dt>
                            <dd className="mt-1 text-[11.5px] text-ink">
                              {formatDate(invoice.dueAt)}
                            </dd>
                          </div>
                          <div>
                            <dt className="eyebrow">{invoice.paidAt ? "Paid" : "Status"}</dt>
                            <dd className="mt-1 text-[11.5px] text-ink">
                              {invoice.paidAt ? formatDate(invoice.paidAt) : meta.label}
                            </dd>
                          </div>
                          <p className="border-t border-line pt-3 text-[10.5px] leading-relaxed text-faint">
                            Net 30 terms. Contact the studio if the purchase order needs to appear
                            on the invoice PDF.
                          </p>
                        </dl>
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
