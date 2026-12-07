import type { DiscountKind, QuoteItem } from "./types";

export interface QuoteTotals {
  subtotalCents: number;
  discountCents: number;
  taxableCents: number;
  taxCents: number;
  totalCents: number;
}

export function lineTotalCents(quantity: number, unitCents: number): number {
  return Math.round(quantity * unitCents);
}

export function computeQuoteTotals(
  items: Array<Pick<QuoteItem, "quantity" | "unitCents">>,
  taxRate: number,
  discountKind: DiscountKind,
  discountValue: number,
): QuoteTotals {
  const subtotalCents = items.reduce(
    (sum, item) => sum + lineTotalCents(item.quantity, item.unitCents),
    0,
  );

  const rawDiscount =
    discountKind === "percent"
      ? Math.round((subtotalCents * discountValue) / 100)
      : discountKind === "fixed"
        ? Math.round(discountValue * 100)
        : 0;

  const discountCents = Math.min(Math.max(rawDiscount, 0), subtotalCents);
  const taxableCents = subtotalCents - discountCents;
  const safeTaxRate = Number.isFinite(taxRate) ? Math.max(0, Math.min(taxRate, 100)) : 0;
  const taxCents = Math.round((taxableCents * safeTaxRate) / 100);

  return {
    subtotalCents,
    discountCents,
    taxableCents,
    taxCents,
    totalCents: taxableCents + taxCents,
  };
}

/** Parses a user-entered dollar amount into integer cents. */
export function parseCents(value: string): number {
  const numeric = Number.parseFloat(value.replace(/,/g, "").trim());
  if (!Number.isFinite(numeric)) return 0;
  return Math.round(numeric * 100);
}

export function parseQuantity(value: string): number {
  const numeric = Number.parseFloat(value.replace(/,/g, "").trim());
  if (!Number.isFinite(numeric)) return 0;
  return numeric;
}

export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2);
}
