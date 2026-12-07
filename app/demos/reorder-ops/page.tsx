import { DemoHeader } from "@/components/ui/demo-header";
import {
  getPoOutbox,
  getPurchaseOrders,
  getReorderSuggestions,
  getStockItems,
} from "@/db/queries/reorder";
import { getDemo } from "@/lib/demos";
import { formatCurrency, formatNumber } from "@/lib/format";
import { ReorderWorkspace } from "./workspace";

export const metadata = { title: "Reorder Ops" };
export const dynamic = "force-dynamic";

export default function ReorderOpsPage() {
  const demo = getDemo("reorder-ops");
  const items = getStockItems();
  const suggestions = getReorderSuggestions();
  const orders = getPurchaseOrders();
  const outbox = getPoOutbox();

  const stockValue = items.reduce((sum, item) => sum + item.onHand * item.unitCostCents, 0);
  const lowCover = items.filter(
    (item) => item.daysCover !== null && item.daysCover < item.leadDays + 7,
  ).length;

  return (
    <div>
      <DemoHeader
        demo={demo!}
        description="Stock levels, reorder points and days of cover from the last thirty days of usage. Anything at or below its threshold becomes an editable purchase-order draft for that supplier, and sending it writes to a mock outbox."
        actions={<span className="chip">Northline Electric · warehouse</span>}
        meta={[
          { label: "Active SKUs", value: `${items.length}` },
          { label: "Below threshold", value: `${suggestions.length} to order` },
          {
            label: "Stock at cost",
            value: formatCurrency(stockValue, { whole: true }),
          },
          { label: "Cover risk", value: `${lowCover} inside lead time + 7 days` },
        ]}
      />

      <ReorderWorkspace
        suggestions={suggestions}
        items={items}
        orders={orders}
        outbox={outbox}
        stockValueCents={stockValue}
        totalUnits={formatNumber(items.reduce((sum, item) => sum + item.onHand, 0))}
      />
    </div>
  );
}
