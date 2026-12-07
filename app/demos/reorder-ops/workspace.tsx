"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Boxes, Check, Loader2, PackageCheck, Send } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { StatusPill } from "@/components/ui/status-pill";
import { classNames, formatCurrency, formatDate, formatNumber } from "@/lib/format";
import { parseQuantity } from "@/lib/quote-math";
import type { PoOutboxEntry, PurchaseOrder, StockItem } from "@/lib/types";
import { sendPurchaseOrderAction } from "./actions";

function coverTone(item: StockItem): "positive" | "warning" | "danger" | "neutral" {
  if (item.daysCover === null) return "neutral";
  if (item.daysCover < item.leadDays) return "danger";
  if (item.daysCover < item.leadDays + 7) return "warning";
  return "positive";
}

export function ReorderWorkspace({
  suggestions,
  items,
  orders,
  outbox,
  stockValueCents,
  totalUnits,
}: {
  suggestions: StockItem[];
  items: StockItem[];
  orders: PurchaseOrder[];
  outbox: PoOutboxEntry[];
  stockValueCents: number;
  totalUnits: string;
}) {
  const router = useRouter();
  const suppliers = useMemo(
    () => Array.from(new Set(suggestions.map((item) => item.supplier))),
    [suggestions],
  );
  const [supplier, setSupplier] = useState(suppliers[0] ?? "");
  const [quantities, setQuantities] = useState<Record<number, string>>(() =>
    Object.fromEntries(suggestions.map((item) => [item.id, String(item.reorderQty)])),
  );
  const [notes, setNotes] = useState("");
  const [sending, setSending] = useState(false);
  const [status, setStatus] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const supplierItems = suggestions.filter((item) => item.supplier === supplier);
  const total = supplierItems.reduce(
    (sum, item) => sum + Math.round(parseQuantity(quantities[item.id] ?? "0")) * item.unitCostCents,
    0,
  );

  async function handleSend() {
    if (!supplier) return;
    setSending(true);
    setStatus(null);

    try {
      const result = await sendPurchaseOrderAction({
        supplier,
        notes,
        lines: supplierItems.map((item) => ({
          itemId: item.id,
          quantity: parseQuantity(quantities[item.id] ?? "0"),
        })),
      });

      if (!result.ok) {
        setStatus({
          tone: "error",
          text: result.errors.lines ?? result.errors.supplier ?? "The order could not be sent.",
        });
        return;
      }

      setStatus({
        tone: "ok",
        text: `${result.number} sent to ${supplier}. The mock outbox has the message.`,
      });
      setNotes("");
      setQuantities((current) => {
        const next = { ...current };
        supplierItems.forEach((item) => {
          next[item.id] = String(item.reorderQty);
        });
        return next;
      });
      router.refresh();
    } catch {
      setStatus({ tone: "error", text: "The purchase order could not be sent." });
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mt-6 flex flex-col gap-6">
      <section className="panel">
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <p className="eyebrow">Purchase-order draft</p>
            <h2 className="mt-1 font-display text-[20px] tracking-tight">Suggested reorder</h2>
            <p className="mt-1 text-[11px] text-faint">
              Threshold rules only — quantities are editable and nothing is sent until you press the
              button.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="chip">{suggestions.length} SKUs below point</span>
            <span className="chip">{suppliers.length} suppliers</span>
          </div>
        </header>

        {suggestions.length === 0 ? (
          <div className="px-5 py-5">
            <EmptyState
              icon={PackageCheck}
              title="Everything is above its reorder point"
              description="No purchase order is suggested right now. The stock table below still shows days of cover for every SKU."
            />
          </div>
        ) : (
          <>
            <div className="flex flex-wrap gap-1.5 border-b border-line px-5 py-3">
              {suppliers.map((name) => {
                const count = suggestions.filter((item) => item.supplier === name).length;
                return (
                  <button
                    key={name}
                    type="button"
                    aria-pressed={supplier === name}
                    onClick={() => {
                      setSupplier(name);
                      setStatus(null);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[10.5px] transition-colors ${
                      supplier === name
                        ? "border-accent/60 bg-[#1a1712] text-accent"
                        : "border-line text-muted hover:border-line-strong hover:text-ink"
                    }`}
                  >
                    {name}
                    <span className="text-faint">{count}</span>
                  </button>
                );
              })}
            </div>

            <div className="border-b border-line">
              {supplierItems.map((item) => {
                const quantity = parseQuantity(quantities[item.id] ?? "0");
                return (
                  <div
                    key={item.id}
                    className="grid gap-3 border-b border-line/60 px-5 py-4 last:border-0 sm:grid-cols-[minmax(0,1fr)_7rem_6rem] sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[10px] text-faint">{item.sku}</span>
                        <StatusPill tone={coverTone(item)}>
                          {item.daysCover === null ? "No usage" : `${item.daysCover} days cover`}
                        </StatusPill>
                      </div>
                      <p className="mt-1 text-[12.5px] text-ink">{item.name}</p>
                      <p className="mt-0.5 text-[10.5px] text-faint">
                        {formatNumber(item.onHand)} {item.unit} on hand · point {item.reorderPoint} ·{" "}
                        {formatNumber(item.usage30d)} used in 30 days
                      </p>
                    </div>

                    <div>
                      <label htmlFor={`qty-${item.id}`} className="label">
                        Order qty
                      </label>
                      <input
                        id={`qty-${item.id}`}
                        className="input text-right"
                        inputMode="numeric"
                        value={quantities[item.id] ?? ""}
                        onChange={(event) =>
                          setQuantities((current) => ({ ...current, [item.id]: event.target.value }))
                        }
                      />
                    </div>

                    <div className="sm:text-right">
                      <p className="eyebrow">Line total</p>
                      <p className="mt-1 font-mono text-[11px] text-ink">
                        {formatCurrency(quantity * item.unitCostCents)}
                      </p>
                      <p className="mt-0.5 text-[9.5px] text-faint">
                        {formatCurrency(item.unitCostCents)} / {item.unit}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="px-5 py-4">
              <label htmlFor="po-notes" className="label">
                Note to supplier
              </label>
              <textarea
                id="po-notes"
                className="input min-h-[64px] resize-y"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Delivery instructions, packaging preference or a needed-by date…"
                maxLength={500}
              />

              {status && (
                <p
                  role="status"
                  className={classNames(
                    "mt-3 border px-3 py-2 text-[11px] leading-relaxed",
                    status.tone === "error"
                      ? "border-[#4a2c26] bg-[#1d1311] text-danger"
                      : "border-[#2d4635] bg-[#111a14] text-ok",
                  )}
                >
                  {status.text}
                </p>
              )}

              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                <div>
                  <p className="eyebrow">Order total · {supplierItems.length} lines</p>
                  <p className="mt-1 font-display text-[24px] leading-none tracking-tight">
                    {formatCurrency(total)}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-accent"
                  onClick={handleSend}
                  disabled={sending || supplierItems.length === 0}
                >
                  {sending ? (
                    <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="size-3.5" aria-hidden="true" />
                  )}
                  {sending ? "Sending…" : "Send purchase order"}
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <Panel
          title="Stock on hand"
          caption={`${items.length} SKUs · ${totalUnits} units · ${formatCurrency(stockValueCents, { whole: true })} at cost`}
          bodyClassName="p-0"
          action={<span className="chip"><Boxes className="size-3" aria-hidden="true" /> Live thresholds</span>}
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-[11px]">
              <thead>
                <tr className="border-b border-line text-faint">
                  <th scope="col" className="eyebrow px-4 py-2.5 font-semibold">Item</th>
                  <th scope="col" className="eyebrow px-2 py-2.5 text-right font-semibold">On hand</th>
                  <th scope="col" className="eyebrow px-2 py-2.5 text-right font-semibold">Point</th>
                  <th scope="col" className="eyebrow px-2 py-2.5 text-right font-semibold">Cover</th>
                  <th scope="col" className="eyebrow px-2 py-2.5 text-right font-semibold">Lead</th>
                  <th scope="col" className="eyebrow px-4 py-2.5 text-right font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-b border-line/60 last:border-0 hover:bg-raised/30">
                    <td className="px-4 py-2.5">
                      <span className="block text-ink">{item.name}</span>
                      <span className="font-mono text-[9.5px] text-faint">{item.sku}</span>
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono text-ink">{item.onHand}</td>
                    <td className="px-2 py-2.5 text-right font-mono text-muted">{item.reorderPoint}</td>
                    <td className={classNames("px-2 py-2.5 text-right font-mono", item.daysCover !== null && item.daysCover < item.leadDays ? "text-danger" : "text-muted")}>
                      {item.daysCover === null ? "—" : `${item.daysCover}d`}
                    </td>
                    <td className="px-2 py-2.5 text-right font-mono text-faint">{item.leadDays}d</td>
                    <td className="px-4 py-2.5 text-right">
                      {item.onHand <= item.reorderPoint ? (
                        <StatusPill tone="warning" dot>Order</StatusPill>
                      ) : coverTone(item) === "danger" ? (
                        <StatusPill tone="danger" dot>Low cover</StatusPill>
                      ) : (
                        <StatusPill tone="positive" dot>OK</StatusPill>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <div className="flex flex-col gap-6">
          <Panel
            title="Purchase orders"
            caption="Sent orders are kept with their line items."
            bodyClassName="p-0"
            action={<span className="chip">{orders.length}</span>}
          >
            {orders.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon={PackageCheck}
                  title="No purchase orders yet"
                  description="Send the suggested order above and it will appear here with its total and lines."
                />
              </div>
            ) : (
              <ul className="divide-y divide-line/60">
                {orders.map((order) => (
                  <li key={order.id} className="px-4 py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-[10.5px] text-ink">{order.number}</p>
                        <p className="mt-0.5 text-[11px] text-muted">{order.supplier}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-[10.5px] text-ink">
                          {formatCurrency(order.totalCents)}
                        </p>
                        <p className="mt-0.5 text-[9.5px] text-faint">
                          {formatDate(order.sentAt ?? order.createdAt, "short")}
                        </p>
                      </div>
                    </div>
                    <p className="mt-1 text-[9.5px] text-faint">
                      {order.lines.length} {order.lines.length === 1 ? "line" : "lines"} ·{" "}
                      {order.lines.reduce((sum, line) => sum + line.quantity, 0)} units
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel
            title="Mock outbox"
            caption="No email leaves the app; the messages are stored here."
            bodyClassName="p-0"
            action={<span className="chip">{outbox.length}</span>}
          >
            {outbox.length === 0 ? (
              <p className="px-4 py-4 text-[11.5px] text-muted">Nothing sent yet.</p>
            ) : (
              <ul className="divide-y divide-line/60">
                {outbox.map((entry) => (
                  <li key={entry.id} className="px-4 py-3">
                    <div className="flex items-center gap-1.5 text-[10.5px] text-ink">
                      <Check className="size-3 text-ok" aria-hidden="true" />
                      {entry.number}
                    </div>
                    <p className="mt-1 truncate text-[10.5px] text-muted">{entry.toEmail}</p>
                    <p className="mt-0.5 text-[9.5px] text-faint">
                      {formatCurrency(entry.totalCents)} · {formatDate(entry.sentAt, "short")}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
