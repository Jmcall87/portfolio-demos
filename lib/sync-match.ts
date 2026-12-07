import type { SyncStatus } from "@/lib/types";

export interface MatchRecord {
  sku: string;
  name: string;
  priceCents: number;
  qty: number;
}

export interface MatchPair {
  sku: string;
  name: string;
  shopPriceCents: number | null;
  accountingPriceCents: number | null;
  shopQty: number | null;
  accountingQty: number | null;
  status: SyncStatus;
  detail: string;
}

export function matchRecords(shop: MatchRecord[], accounting: MatchRecord[]): MatchPair[] {
  const bySku = new Map<string, { shop: MatchRecord[]; accounting: MatchRecord[] }>();

  for (const record of shop) {
    const entry = bySku.get(record.sku) ?? { shop: [], accounting: [] };
    entry.shop.push(record);
    bySku.set(record.sku, entry);
  }

  for (const record of accounting) {
    const entry = bySku.get(record.sku) ?? { shop: [], accounting: [] };
    entry.accounting.push(record);
    bySku.set(record.sku, entry);
  }

  const pairs: MatchPair[] = [];

  for (const [sku, entry] of Array.from(bySku.entries()).sort(([a], [b]) => a.localeCompare(b))) {
    const shopRecord = entry.shop[0] ?? null;
    const accountingRecord = entry.accounting[0] ?? null;
    const name = shopRecord?.name ?? accountingRecord?.name ?? sku;

    if (entry.accounting.length > 1) {
      pairs.push({
        sku,
        name,
        shopPriceCents: shopRecord?.priceCents ?? null,
        accountingPriceCents: accountingRecord?.priceCents ?? null,
        shopQty: shopRecord?.qty ?? null,
        accountingQty: accountingRecord?.qty ?? null,
        status: "duplicate",
        detail: `${entry.accounting.length} accounting rows share this SKU`,
      });
      continue;
    }

    if (!shopRecord) {
      pairs.push({
        sku,
        name,
        shopPriceCents: null,
        accountingPriceCents: accountingRecord?.priceCents ?? null,
        shopQty: null,
        accountingQty: accountingRecord?.qty ?? null,
        status: "missing_shop",
        detail: "Present in accounting, missing from the storefront",
      });
      continue;
    }

    if (!accountingRecord) {
      pairs.push({
        sku,
        name,
        shopPriceCents: shopRecord.priceCents,
        accountingPriceCents: null,
        shopQty: shopRecord.qty,
        accountingQty: null,
        status: "missing_accounting",
        detail: "Present in the storefront, missing from accounting",
      });
      continue;
    }

    if (shopRecord.priceCents !== accountingRecord.priceCents) {
      pairs.push({
        sku,
        name,
        shopPriceCents: shopRecord.priceCents,
        accountingPriceCents: accountingRecord.priceCents,
        shopQty: shopRecord.qty,
        accountingQty: accountingRecord.qty,
        status: "price_drift",
        detail: `Price differs by $${(Math.abs(shopRecord.priceCents - accountingRecord.priceCents) / 100).toFixed(2)}`,
      });
      continue;
    }

    if (shopRecord.qty !== accountingRecord.qty) {
      pairs.push({
        sku,
        name,
        shopPriceCents: shopRecord.priceCents,
        accountingPriceCents: accountingRecord.priceCents,
        shopQty: shopRecord.qty,
        accountingQty: accountingRecord.qty,
        status: "quantity_drift",
        detail: `Stock differs by ${Math.abs(shopRecord.qty - accountingRecord.qty)} units`,
      });
      continue;
    }

    pairs.push({
      sku,
      name,
      shopPriceCents: shopRecord.priceCents,
      accountingPriceCents: accountingRecord.priceCents,
      shopQty: shopRecord.qty,
      accountingQty: accountingRecord.qty,
      status: "matched",
      detail: "Price and stock agree",
    });
  }

  return pairs;
}
