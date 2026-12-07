import { formatCurrency, formatDate, formatQuantity } from "@/lib/format";
import { lineTotalCents, parseCents, parseQuantity, type QuoteTotals } from "@/lib/quote-math";
import type { DiscountKind } from "@/lib/types";

export interface QuoteSheetProps {
  number: string;
  clientName: string;
  clientCompany: string;
  clientEmail: string;
  clientAddress: string;
  issueDate: string;
  validUntil: string;
  items: Array<{ key: string; description: string; quantity: string; unitPrice: string }>;
  totals: QuoteTotals;
  taxRate: number;
  discountKind: DiscountKind;
  discountValue: number;
  notes: string;
}

export function QuoteSheet({
  number,
  clientName,
  clientCompany,
  clientEmail,
  clientAddress,
  issueDate,
  validUntil,
  items,
  totals,
  taxRate,
  discountKind,
  discountValue,
  notes,
}: QuoteSheetProps) {
  const rows = items.filter(
    (item) => item.description.trim() || item.quantity.trim() || item.unitPrice.trim(),
  );

  return (
    <article className="print-sheet w-full border border-line bg-[#f7f3ea] px-6 py-7 text-[#191712] shadow-[0_18px_50px_rgba(0,0,0,0.35)] sm:px-9 sm:py-9">
      <header className="flex flex-col justify-between gap-5 border-b border-[#d6cebd] pb-5 sm:flex-row sm:items-start">
        <div>
          <p className="font-display text-[26px] leading-none tracking-[-0.02em]">
            Northline Electric
          </p>
          <p className="mt-2 text-[8.5px] font-medium uppercase tracking-[0.16em] text-[#6d6455]">
            Licensed electrical contractors · Portland, OR
          </p>
          <p className="mt-1 text-[9.5px] text-[#5b5447]">
            CCB #248117 · (503) 555-0142 · hello@northline.example
          </p>
        </div>
        <div className="sm:text-right">
          <p className="text-[8.5px] font-medium uppercase tracking-[0.18em] text-[#6d6455]">
            Quotation
          </p>
          <p className="mt-1 font-mono text-[12px] text-[#191712]">{number}</p>
          <p className="mt-2 text-[9.5px] text-[#5b5447]">
            Issued {issueDate ? formatDate(issueDate) : "—"}
          </p>
          <p className="text-[9.5px] text-[#5b5447]">
            Valid until {validUntil ? formatDate(validUntil) : "—"}
          </p>
        </div>
      </header>

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <div>
          <p className="text-[8px] font-medium uppercase tracking-[0.16em] text-[#6d6455]">
            Prepared for
          </p>
          <p className="mt-1.5 text-[12px] font-medium">{clientName || "Client name"}</p>
          {clientCompany && <p className="text-[10.5px] text-[#3f3a31]">{clientCompany}</p>}
          {clientAddress && (
            <p className="mt-1 whitespace-pre-line text-[9.5px] leading-relaxed text-[#5b5447]">
              {clientAddress}
            </p>
          )}
          {clientEmail && <p className="mt-1 text-[9.5px] text-[#5b5447]">{clientEmail}</p>}
        </div>

        <div className="sm:text-right">
          <p className="text-[8px] font-medium uppercase tracking-[0.16em] text-[#6d6455]">
            From
          </p>
          <p className="mt-1.5 text-[11px] text-[#191712]">Joshua Mcallister</p>
          <p className="text-[9.5px] text-[#5b5447]">Northline Electric</p>
          <p className="mt-1 text-[9.5px] text-[#5b5447]">1420 NE Alberta St</p>
          <p className="text-[9.5px] text-[#5b5447]">Portland, OR 97211</p>
        </div>
      </div>

      <table className="mt-6 w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-[#191712]">
            <th className="pb-2 text-[8px] font-medium uppercase tracking-[0.14em] text-[#4f4839]">
              Description
            </th>
            <th className="pb-2 text-right text-[8px] font-medium uppercase tracking-[0.14em] text-[#4f4839]">
              Qty
            </th>
            <th className="pb-2 text-right text-[8px] font-medium uppercase tracking-[0.14em] text-[#4f4839]">
              Unit
            </th>
            <th className="pb-2 text-right text-[8px] font-medium uppercase tracking-[0.14em] text-[#4f4839]">
              Amount
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={4} className="py-4 text-[10px] italic text-[#7a7162]">
                Line items will appear here as you build the quote.
              </td>
            </tr>
          ) : (
            rows.map((item) => {
              const quantity = parseQuantity(item.quantity);
              const unitCents = parseCents(item.unitPrice);

              return (
                <tr key={item.key} className="border-b border-[#e2dbcc] align-top">
                  <td className="py-2 pr-3 text-[10.5px] leading-snug">
                    {item.description || "—"}
                  </td>
                  <td className="py-2 text-right font-mono text-[9.5px]">
                    {formatQuantity(quantity)}
                  </td>
                  <td className="py-2 text-right font-mono text-[9.5px]">
                    {formatCurrency(unitCents)}
                  </td>
                  <td className="py-2 text-right font-mono text-[9.5px]">
                    {formatCurrency(lineTotalCents(quantity, unitCents))}
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>

      <div className="mt-4 flex justify-end">
        <dl className="w-full max-w-[260px] text-[10px]">
          <div className="flex justify-between border-b border-[#e2dbcc] py-1.5">
            <dt className="text-[#5b5447]">Subtotal</dt>
            <dd className="font-mono">{formatCurrency(totals.subtotalCents)}</dd>
          </div>

          {totals.discountCents > 0 && (
            <div className="flex justify-between border-b border-[#e2dbcc] py-1.5">
              <dt className="text-[#5b5447]">
                Discount
                {discountKind === "percent" ? ` (${discountValue}%)` : ""}
              </dt>
              <dd className="font-mono">−{formatCurrency(totals.discountCents)}</dd>
            </div>
          )}

          {taxRate > 0 && (
            <div className="flex justify-between border-b border-[#e2dbcc] py-1.5">
              <dt className="text-[#5b5447]">Tax ({taxRate}%)</dt>
              <dd className="font-mono">{formatCurrency(totals.taxCents)}</dd>
            </div>
          )}

          <div className="mt-1 flex items-baseline justify-between border-t border-[#191712] pt-2">
            <dt className="text-[8.5px] font-medium uppercase tracking-[0.16em]">Total</dt>
            <dd className="font-display text-[24px] leading-none tracking-tight">
              {formatCurrency(totals.totalCents)}
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-6 border-t border-[#d6cebd] pt-4">
        <p className="text-[8px] font-medium uppercase tracking-[0.16em] text-[#6d6455]">
          Terms & notes
        </p>
        <p className="mt-1.5 whitespace-pre-line text-[9.5px] leading-relaxed text-[#3f3a31]">
          {notes ||
            "Add payment terms, access notes and exclusions. This text prints exactly as written."}
        </p>
      </div>

      <footer className="mt-7 flex flex-col justify-between gap-4 border-t border-[#d6cebd] pt-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[8px] font-medium uppercase tracking-[0.16em] text-[#6d6455]">
            Prepared by
          </p>
          <p className="mt-1 font-display text-[15px] leading-none">Joshua Mcallister</p>
          <p className="mt-1 text-[9px] text-[#5b5447]">Mcallister Studio for Northline Electric</p>
        </div>
        <p className="text-[8.5px] leading-relaxed text-[#6d6455] sm:text-right">
          Payment by bank transfer — details on the invoice.
          <br />
          Thank you for the opportunity to quote.
        </p>
      </footer>
    </article>
  );
}
