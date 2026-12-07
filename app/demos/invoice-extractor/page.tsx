import { DemoHeader } from "@/components/ui/demo-header";
import {
  getExtractions,
  getExtractionStats,
  getSupplierMonthTotals,
} from "@/db/queries/extractions";
import { getDemo } from "@/lib/demos";
import { formatCurrency, formatDate, formatMonthYear } from "@/lib/format";
import { InvoiceWorkspace } from "./workspace";

export const metadata = { title: "Invoice Extractor" };
export const dynamic = "force-dynamic";

const CONFIDENCE_TONE = (value: number) =>
  value >= 0.85 ? "text-ok" : value >= 0.65 ? "text-accent" : "text-danger";

export default function InvoiceExtractorPage() {
  const demo = getDemo("invoice-extractor");
  const extractions = getExtractions();
  const totals = getSupplierMonthTotals();
  const stats = getExtractionStats();

  const months = Array.from(new Set(totals.map((row) => row.month))).sort().reverse();
  const suppliers = Array.from(new Set(totals.map((row) => row.supplier)));
  const monthMax = Math.max(1, ...totals.map((row) => row.totalCents));

  return (
    <div>
      <DemoHeader
        demo={demo!}
        description="Drop in a supplier PDF or paste the invoice body. Every field comes back with a confidence score, the review form is editable, and corrected invoices are saved with their line items and spend totals."
        actions={<span className="chip">PDF text + deterministic parse</span>}
        meta={[
          { label: "Saved invoices", value: `${stats.count} · ${stats.suppliers} suppliers` },
          { label: "Total captured", value: formatCurrency(stats.totalCents, { whole: true }) },
          { label: "Needs review", value: `${stats.needsReview} below 80% confidence` },
          { label: "Storage", value: "SQLite · line items kept" },
        ]}
      />

      <InvoiceWorkspace />

      <div className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <section className="panel">
          <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <h2 className="font-display text-[18px] tracking-tight">Recent extractions</h2>
              <p className="mt-1 text-[11px] text-faint">Saved rows, including corrected values.</p>
            </div>
            <span className="chip">{extractions.length}</span>
          </header>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-left text-[11.5px]">
              <thead>
                <tr className="border-b border-line text-faint">
                  <th scope="col" className="eyebrow px-4 py-2.5 font-semibold">Supplier</th>
                  <th scope="col" className="eyebrow px-3 py-2.5 font-semibold">Invoice</th>
                  <th scope="col" className="eyebrow px-3 py-2.5 font-semibold">Date</th>
                  <th scope="col" className="eyebrow px-3 py-2.5 text-right font-semibold">Total</th>
                  <th scope="col" className="eyebrow px-3 py-2.5 text-right font-semibold">Lines</th>
                  <th scope="col" className="eyebrow px-4 py-2.5 text-right font-semibold">Confidence</th>
                </tr>
              </thead>
              <tbody>
                {extractions.map((extraction) => {
                  const values = Object.values(extraction.confidence);
                  const average = values.reduce((sum, value) => sum + value, 0) / (values.length || 1);

                  return (
                    <tr key={extraction.id} className="border-b border-line/60 last:border-0 hover:bg-raised/40">
                      <td className="px-4 py-2.5 text-ink">{extraction.supplier}</td>
                      <td className="px-3 py-2.5 font-mono text-[10.5px] text-muted">
                        {extraction.invoiceNumber}
                      </td>
                      <td className="px-3 py-2.5 text-muted">
                        {formatDate(extraction.invoiceDate, "short")}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-ink">
                        {formatCurrency(extraction.totalCents)}
                      </td>
                      <td className="px-3 py-2.5 text-right text-muted">{extraction.lines.length}</td>
                      <td className={`px-4 py-2.5 text-right font-mono text-[10.5px] ${CONFIDENCE_TONE(average)}`}>
                        {Math.round(average * 100)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="panel">
          <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <h2 className="font-display text-[18px] tracking-tight">Spend by supplier and month</h2>
              <p className="mt-1 text-[11px] text-faint">Saved invoice totals, grouped by invoice month.</p>
            </div>
          </header>

          <div className="px-5 py-4">
            {months.map((month) => {
              const rows = totals.filter((row) => row.month === month);

              return (
                <div key={month} className="border-b border-line/60 py-3 first:pt-0 last:border-0 last:pb-0">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="text-[11.5px] text-ink">{formatMonthYear(`${month}-15T12:00:00Z`)}</p>
                    <p className="font-mono text-[10px] text-faint">
                      {formatCurrency(rows.reduce((sum, row) => sum + row.totalCents, 0), {
                        whole: true,
                      })}
                    </p>
                  </div>

                  <div className="mt-2 flex flex-col gap-1.5">
                    {rows.map((row) => (
                      <div key={`${month}-${row.supplier}`} className="grid grid-cols-[minmax(0,1fr)_5.5rem] items-center gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-[10.5px] text-muted">{row.supplier}</span>
                            <span className="shrink-0 font-mono text-[9.5px] text-faint">
                              {row.invoices} inv
                            </span>
                          </div>
                          <div className="mt-1 h-1 bg-raised">
                            <div
                              className="h-full bg-accent/70"
                              style={{ width: `${Math.max(4, (row.totalCents / monthMax) * 100)}%` }}
                            />
                          </div>
                        </div>
                        <span className="text-right font-mono text-[10px] text-ink">
                          {formatCurrency(row.totalCents, { whole: true })}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <p className="border-t border-line px-5 py-3 text-[10px] leading-relaxed text-faint">
            {suppliers.length} suppliers across {months.length} months. Totals update when a
            corrected extraction is saved.
          </p>
        </section>
      </div>
    </div>
  );
}
