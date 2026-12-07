import { DemoHeader } from "@/components/ui/demo-header";
import {
  getApiOrderStats,
  getApiRequestLogs,
  listOrders,
} from "@/db/queries/api-orders";
import { getDemo } from "@/lib/demos";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { ApiConsole } from "./console";

export const metadata = { title: "API Console" };
export const dynamic = "force-dynamic";

export default function ApiConsolePage() {
  const demo = getDemo("api-console");
  const orders = listOrders({ limit: 8 });
  const logs = getApiRequestLogs(12);
  const stats = getApiOrderStats();

  return (
    <div>
      <DemoHeader
        demo={demo!}
        description="A small real REST resource for orders — list, create and update through /api/v1/orders — plus a console that edits the JSON body, sends the request and records the status, timing and response."
        actions={<span className="chip">/api/v1/orders · server-side</span>}
        meta={[
          { label: "Orders", value: `${stats.orders} · ${stats.items} line items` },
          { label: "Order value", value: formatCurrency(stats.revenueCents, { whole: true }) },
          { label: "Pending", value: `${stats.pending}` },
          { label: "Logged requests", value: `${logs.length} most recent` },
        ]}
      />

      <ApiConsole orders={orders} logs={logs} />

      <section className="panel mt-6">
        <header className="border-b border-line px-5 py-4">
          <h2 className="font-display text-[18px] tracking-tight">Resource state</h2>
          <p className="mt-1 text-[11px] text-faint">
            The same rows the API returns. Changes made in the console appear here after refresh.
          </p>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] border-collapse text-left text-[11.5px]">
            <thead>
              <tr className="border-b border-line text-faint">
                <th scope="col" className="eyebrow px-4 py-2.5 font-semibold">Reference</th>
                <th scope="col" className="eyebrow px-3 py-2.5 font-semibold">Customer</th>
                <th scope="col" className="eyebrow px-3 py-2.5 font-semibold">Status</th>
                <th scope="col" className="eyebrow px-3 py-2.5 text-right font-semibold">Items</th>
                <th scope="col" className="eyebrow px-3 py-2.5 text-right font-semibold">Total</th>
                <th scope="col" className="eyebrow px-4 py-2.5 text-right font-semibold">Updated</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id} className="border-b border-line/60 last:border-0 hover:bg-raised/30">
                  <td className="px-4 py-2.5 font-mono text-[10.5px] text-ink">{order.reference}</td>
                  <td className="px-3 py-2.5">
                    <span className="block text-ink">{order.customer}</span>
                    <span className="text-[9.5px] text-faint">{order.email}</span>
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[9.5px] uppercase tracking-[0.06em] ${
                        order.status === "paid"
                          ? "border-[#2d4635] text-ok"
                          : order.status === "cancelled"
                            ? "border-[#4a2c26] text-danger"
                            : "border-line text-muted"
                      }`}
                    >
                      {order.status}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-muted">{order.items.length}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-ink">
                    {formatCurrency(order.totalCents)}
                  </td>
                  <td className="px-4 py-2.5 text-right text-[10px] text-faint">
                    {formatDateTime(order.updatedAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
