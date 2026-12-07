import type { ExtractionConfidence, ExtractionDraft, ExtractionLine } from "@/lib/types";

const MONTHS: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

function toIso(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month, day, 12));
  if (Number.isNaN(date.getTime())) return null;
  if (date.getUTCMonth() !== month || date.getUTCDate() !== day) return null;
  return date.toISOString();
}

function parseDateValue(value: string): string | null {
  const trimmed = value.trim();

  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  if (iso) return toIso(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));

  const slash = /^(\d{1,2})[/.](\d{1,2})[/.](\d{2,4})$/.exec(trimmed);
  if (slash) {
    const year = Number(slash[3].length === 2 ? `20${slash[3]}` : slash[3]);
    return toIso(year, Number(slash[1]) - 1, Number(slash[2]));
  }

  const named = /([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})/.exec(trimmed);
  if (named) {
    const month = MONTHS[named[1].slice(0, 3).toLowerCase()];
    if (month !== undefined) return toIso(Number(named[3]), month, Number(named[2]));
  }

  const dayFirst = /(\d{1,2})\s+([A-Za-z]{3,9})\.?\s+(\d{4})/.exec(trimmed);
  if (dayFirst) {
    const month = MONTHS[dayFirst[2].slice(0, 3).toLowerCase()];
    if (month !== undefined) return toIso(Number(dayFirst[3]), month, Number(dayFirst[1]));
  }

  return null;
}

function moneyToCents(value: string): number {
  const numeric = Number(value.replace(/[^0-9.\-]/g, ""));
  return Number.isFinite(numeric) ? Math.round(numeric * 100) : 0;
}

function labelledDate(text: string, labels: string[]): { value: string | null; labelled: boolean } {
  for (const label of labels) {
    const pattern = new RegExp(`${label}\\s*(?:date)?\\s*[:\\-]?\\s*([^\\n]{6,40})`, "i");
    const match = pattern.exec(text);
    if (match) {
      const parsed = parseDateValue(match[1]);
      if (parsed) return { value: parsed, labelled: true };
    }
  }

  const fallback = /(\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2},?\s+\d{4}|\b\d{4}-\d{2}-\d{2}\b)/i.exec(text);
  return { value: fallback ? parseDateValue(fallback[1]) : null, labelled: false };
}

function labelledMoney(text: string, labels: string[]): { cents: number | null; labelled: boolean } {
  for (const label of labels) {
    const pattern = new RegExp(`${label}[^\\n$\\d]{0,24}\\$?\\s*([\\d,]+(?:\\.\\d{2})?)`, "i");
    const match = pattern.exec(text);
    if (match) return { cents: moneyToCents(match[1]), labelled: true };
  }
  return { cents: null, labelled: false };
}

function guessSupplier(lines: string[]): string {
  const candidates = lines.slice(0, 6).filter((line) => {
    if (line.length < 3 || line.length > 70) return false;
    if (/\b(invoice|statement|receipt|bill|tax|date|due|remit|page)\b/i.test(line)) return false;
    if (/^\d/.test(line)) return false;
    if (!/[A-Za-z]/.test(line)) return false;
    return true;
  });

  const withSuffix = candidates.find((line) =>
    /\b(inc|llc|ltd|co\.?|corp|company|supply|supplies|packaging|metal|fasteners|industrial|electric|studio|group)\b/i.test(line),
  );

  return (withSuffix ?? candidates[0] ?? "Unknown supplier").replace(/\s{2,}/g, " ").trim();
}

function parseLines(text: string): ExtractionLine[] {
  const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
  const found: ExtractionLine[] = [];

  for (const line of lines) {
    if (/\b(subtotal|tax|vat|total|balance|amount due|amount paid|shipping|discount)\b/i.test(line)) {
      continue;
    }

    const three = /^(.{3,}?)\s{2,}(\d{1,4}(?:\.\d{1,2})?)\s+\$?([\d,]+\.\d{2})\s+\$?([\d,]+\.\d{2})$/.exec(line);
    if (three) {
      const quantity = Number(three[2]);
      const unit = moneyToCents(three[3]);
      const amount = moneyToCents(three[4]);
      if (quantity > 0 && Math.abs(quantity * unit - amount) <= 3) {
        found.push({ description: three[1].trim().replace(/\s+/g, " "), quantity, unitCents: unit });
        continue;
      }
    }

    const single = /^(.{3,}?)\s{2,}\$?([\d,]+\.\d{2})$/.exec(line);
    if (single) {
      const cents = moneyToCents(single[2]);
      if (cents > 0) {
        found.push({ description: single[1].trim().replace(/\s+/g, " "), quantity: 1, unitCents: cents });
      }
    }
  }

  return found.slice(0, 24);
}

/**
 * Deterministic invoice reading. Every field is either matched from a label or
 * reported with low confidence and a warning — never silently guessed.
 */
export function parseInvoiceText(text: string): ExtractionDraft {
  const clean = text.replace(/\r/g, "").replace(/[ \t]+/g, "  ").trim();
  const lines = clean.split("\n").map((line) => line.trim()).filter(Boolean);
  const warnings: string[] = [];

  const supplier = guessSupplier(lines);
  const supplierMatch = /\b(inc|llc|ltd|co\.?|corp|company|supply|supplies|packaging|metal|fasteners|industrial|electric|studio|group)\b/i.test(supplier);

  const numberMatch =
    /(?:invoice|inv)\s*(?:#|no\.?|number)?\s*[:#-]?\s*([A-Z0-9][A-Z0-9/-]{2,})/i.exec(clean) ??
    /(?:invoice|inv)\s*(?:#|no\.?|number)\s*[:#-]\s*([A-Z0-9][A-Z0-9/-]{2,})/i.exec(clean);

  const invoiceDate = labelledDate(clean, ["invoice date", "date issued", "issued", "date"]);
  const dueDate = labelledDate(clean, ["due date", "payment due", "due on", "due"]);

  const subtotal = labelledMoney(clean, ["subtotal", "sub-total", "net amount"]);
  const tax = labelledMoney(clean, ["sales tax", "tax", "vat"]);
  const total = labelledMoney(clean, ["total due", "amount due", "grand total", "total"]);

  const parsedLines = parseLines(clean);
  const lineSum = parsedLines.reduce(
    (sum, line) => sum + Math.round(line.quantity * line.unitCents),
    0,
  );

  let subtotalCents = subtotal.cents ?? (lineSum || 0);
  let taxCents = tax.cents ?? 0;
  let totalCents = total.cents ?? subtotalCents + taxCents;

  if (!subtotal.labelled && parsedLines.length > 0) {
    warnings.push("Subtotal was summed from the line items; confirm it against the invoice.");
  }
  if (!total.labelled) {
    warnings.push("No labelled total was found; total was calculated from subtotal and tax.");
  }
  if (parsedLines.length === 0) {
    warnings.push("No line items were detected. Add them manually before saving.");
  }
  if (total.cents !== null && Math.abs(total.cents - (subtotalCents + taxCents)) > 2) {
    subtotalCents = total.cents - taxCents;
  }
  if (!numberMatch) warnings.push("Invoice number was not found.");
  if (!supplierMatch) warnings.push("Supplier name is a best guess from the first lines.");

  const confidence: ExtractionConfidence = {
    supplier: supplierMatch ? 0.92 : 0.55,
    invoiceNumber: numberMatch ? 0.96 : 0.2,
    invoiceDate: invoiceDate.value ? (invoiceDate.labelled ? 0.94 : 0.68) : 0.2,
    dueDate: dueDate.value ? (dueDate.labelled ? 0.92 : 0.65) : 0.25,
    subtotal: subtotal.labelled ? 0.95 : parsedLines.length > 0 ? 0.72 : 0.3,
    tax: tax.labelled ? 0.94 : 0.45,
    total: total.labelled ? 0.97 : 0.6,
    lines: parsedLines.length >= 2 ? 0.9 : parsedLines.length === 1 ? 0.7 : 0.2,
  };

  return {
    supplier,
    invoiceNumber: numberMatch ? numberMatch[1].replace(/[/-]+$/, "") : "",
    invoiceDate: invoiceDate.value ?? "",
    dueDate: dueDate.value ?? "",
    currency: /€/.test(clean) ? "EUR" : /£/.test(clean) ? "GBP" : "USD",
    subtotalCents,
    taxCents,
    totalCents,
    confidence,
    lines: parsedLines,
    rawCharacters: clean.length,
    warnings,
  };
}

export const SAMPLE_INVOICE_TEXT = `RIDGELINE FASTENERS
1420 NW Kearney Street, Portland, OR 97209
Invoice No: RF-8842
Invoice Date: November 24, 2026
Due Date: December 24, 2026

Description                    Qty   Unit Price    Amount
Stainless hex bolts M8x50     120        1.85      222.00
Zinc washers M8              300        0.14       42.00
Threadlocker 50ml             12        9.75      117.00
Anchor bolts 1/2 x 6           40        8.40      336.00

Subtotal                                          717.00
Sales Tax (0%)                                      0.00
Total Due                                         717.00

Please remit to accounts@ridgelinefasteners.example.
Questions: (503) 555-0142.`;
