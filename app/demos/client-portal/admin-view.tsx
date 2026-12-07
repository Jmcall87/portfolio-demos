import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { BilledChart } from "@/components/charts/billed-chart";
import { Panel } from "@/components/ui/panel";
import { StatTile } from "@/components/ui/stat-tile";
import { StatusPill } from "@/components/ui/status-pill";
import { formatCurrency, formatDate, invoiceState } from "@/lib/format";
import type { AdminOverview, InvoiceSummary } from "@/lib/types";
import { AdminInvoiceAction } from "./admin-invoice-action";

function invoicePill(invoice: InvoiceSummary) {
  const state = invoiceState(invoice.status, invoice.dueAt);

  if (state === "paid") return <StatusPill tone="positive" dot>Paid</StatusPill>;
  if (state === "overdue") return <StatusPill tone="danger" dot>Overdue</StatusPill>;
  if (state === "sent") return <StatusPill tone="accent" dot>Sent</StatusPill>;
  return <StatusPill tone="neutral">Draft</StatusPill>;
}

export function AdminView({ overview }: { overview: AdminOverview }) {
  const sentInvoices = overview.invoices.filter((invoice) => invoice.status === "sent");
  const maxAging = Math.max(...overview.aging.map((bucket) => bucket.amountCents), 1);

  return (
    <div className="mt-8 flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-px border border-line bg-line lg:grid-cols-4">
        <StatTile
          label="Outstanding"
          value={formatCurrency(overview.totals.outstandingCents, { whole: true })}
          note={`${sentInvoices.length} invoices awaiting payment`}
        />
        <StatTile
          label="Overdue"
          value={formatCurrency(overview.totals.overdueCents, { whole: true })}
          note={
            overview.totals.overdueCents > 0
              ? "Past the 30-day term"
              : "Nothing past due"
          }
          tone={overview.totals.overdueCents > 0 ? "danger" : "default"}
        />
        <StatTile
          label="Collected · 90 days"
          value={formatCurrency(overview.totals.paid90dCents, { whole: true })}
          note="Settled invoices, last quarter"
          tone="positive"
        />
        <StatTile
          label="Active projects"
          value={String(overview.totals.activeProjects).padStart(2, "0")}
          note={`${overview.totals.clientCount} client accounts`}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        <Panel title="Billed by month" caption="Sent and paid invoices, last six months">
          <BilledChart data={overview.monthly} />
        </Panel>

        <Panel title="Receivables aging" caption="Open invoices by days past due">
          <ul className="flex flex-col gap-4">
            {overview.aging.map((bucket) => (
              <li key={bucket.label}>
                <div className="flex items-baseline justify-between gap-3 text-[12px]">
                  <span className="text-muted">
                    {bucket.label} <span className="text-faint">· {bucket.count}</span>
                  </span>
                  <span className="font-mono text-[11.5px] text-ink">
                    {formatCurrency(bucket.amountCents, { whole: true })}
                  </span>
                </div>
                <div className="mt-2 h-[3px] w-full bg-line">
                  <div
                    className={`h-full ${
                      bucket.label === "Current" ? "bg-line-strong" : "bg-danger"
                    }`}
                    style={{ width: `${Math.round((bucket.amountCents / maxAging) * 100)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-5 border-t border-line pt-3 text-[10.5px] leading-relaxed text-faint">
            Work pauses on undisputed invoices at 45 days, after written notice. Drafts are excluded
            from outstanding until they are sent.
          </p>
        </Panel>
      </div>

      <Panel
        title="Client health"
        caption="Open balances and lifetime value, highest exposure first"
        bodyClassName="px-0 pb-0 pt-0"
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[11.5px]">
            <thead>
              <tr className="border-b border-line text-faint">
                <th scope="col" className="eyebrow px-5 py-3 font-semibold">Client</th>
                <th scope="col" className="eyebrow hidden px-3 py-3 font-semibold md:table-cell">Contact</th>
                <th scope="col" className="eyebrow px-3 py-3 text-right font-semibold">Active</th>
                <th scope="col" className="eyebrow px-3 py-3 text-right font-semibold">Outstanding</th>
                <th scope="col" className="eyebrow hidden px-3 py-3 text-right font-semibold sm:table-cell">Overdue</th>
                <th scope="col" className="eyebrow hidden px-3 py-3 text-right font-semibold lg:table-cell">Lifetime paid</th>
                <th scope="col" className="px-5 py-3 text-right font-semibold">
                  <span className="sr-only">Open portal</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {overview.clients.map((client) => (
                <tr key={client.id} className="border-b border-line/60 last:border-0 hover:bg-raised/40">
                  <td className="px-5 py-3">
                    <p className="text-ink">{client.name}</p>
                    <p className="mt-0.5 text-[10px] text-faint">{client.industry}</p>
                  </td>
                  <td className="hidden px-3 py-3 text-muted md:table-cell">
                    {client.contactName}
                    <span className="block text-[10px] text-faint">{client.location}</span>
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-muted">
                    {client.activeProjects}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-ink">
                    {formatCurrency(client.outstandingCents, { whole: true })}
                  </td>
                  <td
                    className={`hidden px-3 py-3 text-right font-mono sm:table-cell ${
                      client.overdueCents > 0 ? "text-danger" : "text-faint"
                    }`}
                  >
                    {client.overdueCents > 0
                      ? formatCurrency(client.overdueCents, { whole: true })
                      : "—"}
                  </td>
                  <td className="hidden px-3 py-3 text-right font-mono text-muted lg:table-cell">
                    {formatCurrency(client.lifetimeCents, { whole: true })}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <Link
                      href={`/demos/client-portal?view=client&client=${client.id}`}
                      className="inline-flex items-center gap-1 text-[10.5px] text-muted transition-colors hover:text-accent"
                    >
                      Portal
                      <ArrowUpRight className="size-3" aria-hidden="true" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel
        title="Invoices requiring attention"
        caption="Sent invoices, newest first — marking paid writes to the database and the activity log"
        bodyClassName="px-0 pb-0 pt-0"
      >
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[11.5px]">
            <thead>
              <tr className="border-b border-line text-faint">
                <th scope="col" className="eyebrow px-5 py-3 font-semibold">Invoice</th>
                <th scope="col" className="eyebrow hidden px-3 py-3 font-semibold sm:table-cell">Client</th>
                <th scope="col" className="eyebrow hidden px-3 py-3 font-semibold md:table-cell">Issued</th>
                <th scope="col" className="eyebrow px-3 py-3 text-right font-semibold">Amount</th>
                <th scope="col" className="eyebrow px-3 py-3 text-right font-semibold">Status</th>
                <th scope="col" className="px-5 py-3 text-right font-semibold">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {overview.invoices.slice(0, 9).map((invoice) => (
                <tr key={invoice.id} className="border-b border-line/60 last:border-0">
                  <td className="px-5 py-3 font-mono text-[11px] text-ink">
                    {invoice.number}
                    <span className="mt-0.5 block max-w-[16rem] truncate font-sans text-[10px] text-faint">
                      {invoice.projectName ?? invoice.memo}
                    </span>
                  </td>
                  <td className="hidden px-3 py-3 text-muted sm:table-cell">{invoice.clientName}</td>
                  <td className="hidden px-3 py-3 text-muted md:table-cell">
                    {formatDate(invoice.issuedAt, "short")}
                  </td>
                  <td className="px-3 py-3 text-right font-mono text-ink">
                    {formatCurrency(invoice.totalCents)}
                  </td>
                  <td className="px-3 py-3 text-right">{invoicePill(invoice)}</td>
                  <td className="px-5 py-3 text-right">
                    {invoice.status === "sent" ? (
                      <AdminInvoiceAction invoiceId={invoice.id} number={invoice.number} />
                    ) : (
                      <span className="text-[10px] text-faint">
                        {invoice.status === "paid" ? "Settled" : "Draft"}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
