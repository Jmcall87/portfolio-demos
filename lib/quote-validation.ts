import { parseCents, parseQuantity, type QuoteTotals } from "./quote-math";
import type { DiscountKind, QuoteStatus } from "./types";

export interface QuoteDraftItem {
  key: string;
  description: string;
  quantity: string;
  unitPrice: string;
}

export interface QuoteDraft {
  clientName: string;
  clientCompany: string;
  clientEmail: string;
  clientAddress: string;
  issueDate: string;
  validUntil: string;
  taxRate: string;
  discountKind: DiscountKind;
  discountValue: string;
  notes: string;
  status: QuoteStatus;
  items: QuoteDraftItem[];
}

export interface SaveQuotePayload {
  id: number | null;
  clientName: string;
  clientCompany: string;
  clientEmail: string;
  clientAddress: string;
  issueDate: string;
  validUntil: string;
  taxRate: number;
  discountKind: DiscountKind;
  discountValue: number;
  notes: string;
  status: QuoteStatus;
  items: Array<{ description: string; quantity: number; unitCents: number }>;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateQuoteDraft(
  draft: QuoteDraft,
  totals: QuoteTotals,
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!draft.clientName.trim()) {
    errors.clientName = "Add the client's name.";
  }

  if (!draft.clientEmail.trim()) {
    errors.clientEmail = "Add an email address for the client.";
  } else if (!EMAIL_PATTERN.test(draft.clientEmail.trim())) {
    errors.clientEmail = "That email address doesn’t look right.";
  }

  if (!draft.issueDate) errors.issueDate = "Choose an issue date.";
  if (!draft.validUntil) errors.validUntil = "Choose a validity date.";
  if (draft.issueDate && draft.validUntil && draft.validUntil < draft.issueDate) {
    errors.validUntil = "The quote must stay valid after it is issued.";
  }

  const tax = Number(draft.taxRate);
  if (!Number.isFinite(tax) || tax < 0 || tax > 30) {
    errors.taxRate = "Tax must be between 0 and 30%.";
  }

  const discount = Number(draft.discountValue);
  if (draft.discountKind === "percent" && (!Number.isFinite(discount) || discount < 0 || discount > 100)) {
    errors.discountValue = "Enter a percentage between 0 and 100.";
  }
  if (draft.discountKind === "fixed" && (!Number.isFinite(discount) || discount < 0)) {
    errors.discountValue = "Enter a discount of zero or more.";
  }
  if (
    draft.discountKind === "fixed" &&
    totals.subtotalCents > 0 &&
    totals.discountCents >= totals.subtotalCents
  ) {
    errors.discountValue = "The discount cannot exceed the subtotal.";
  }

  const filledItems = draft.items.filter(
    (item) => item.description.trim() || item.quantity.trim() || item.unitPrice.trim(),
  );

  if (filledItems.length === 0) {
    errors.items = "Add at least one line item with a description and a price.";
  }

  for (const item of draft.items) {
    const touched = item.description.trim() || item.quantity.trim() || item.unitPrice.trim();
    if (!touched) continue;

    if (!item.description.trim()) {
      errors[`item:${item.key}:description`] = "Describe the work or material.";
    }

    const quantity = parseQuantity(item.quantity);
    if (!(quantity > 0)) {
      errors[`item:${item.key}:quantity`] = "Quantity must be above zero.";
    } else if (quantity > 9999) {
      errors[`item:${item.key}:quantity`] = "That quantity is too large for a quote.";
    }

    if (!item.unitPrice.trim()) {
      errors[`item:${item.key}:unitPrice`] = "Add a unit price.";
    } else if (parseCents(item.unitPrice) < 0) {
      errors[`item:${item.key}:unitPrice`] = "Price cannot be negative.";
    }
  }

  return errors;
}
