"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, FileSearch, Loader2, Plus, RotateCcw, Save, Upload, Trash2 } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { classNames, formatCurrency } from "@/lib/format";
import { SAMPLE_INVOICE_TEXT } from "@/lib/invoice-parse";
import { centsToInput, parseCents, parseQuantity } from "@/lib/quote-math";
import type { ExtractionConfidence, ExtractionDraft } from "@/lib/types";
import { saveExtractionAction } from "./actions";

type Mode = "pdf" | "paste";
type ConfidenceKey = keyof ExtractionConfidence;

interface DraftLine {
  key: string;
  description: string;
  quantity: string;
  unitPrice: string;
}

interface DraftState {
  supplier: string;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  currency: string;
  subtotal: string;
  tax: string;
  total: string;
  confidence: ExtractionConfidence;
  lines: DraftLine[];
}

const CONFIDENCE_LABELS: Record<ConfidenceKey, string> = {
  supplier: "Supplier",
  invoiceNumber: "Invoice no.",
  invoiceDate: "Invoice date",
  dueDate: "Due date",
  subtotal: "Subtotal",
  tax: "Tax",
  total: "Total",
  lines: "Line items",
};

function lineKey(): string {
  return `line-${Math.random().toString(36).slice(2, 9)}`;
}

function stateFromDraft(draft: ExtractionDraft): DraftState {
  return {
    supplier: draft.supplier,
    invoiceNumber: draft.invoiceNumber,
    invoiceDate: draft.invoiceDate.slice(0, 10),
    dueDate: draft.dueDate.slice(0, 10),
    currency: draft.currency,
    subtotal: centsToInput(draft.subtotalCents),
    tax: centsToInput(draft.taxCents),
    total: centsToInput(draft.totalCents),
    confidence: draft.confidence,
    lines: draft.lines.map((line) => ({
      key: lineKey(),
      description: line.description,
      quantity: String(line.quantity),
      unitPrice: centsToInput(line.unitCents),
    })),
  };
}

function toneFor(value: number): string {
  return value >= 0.85 ? "text-ok" : value >= 0.65 ? "text-accent" : "text-danger";
}

function Confidence({ value, edited }: { value: number; edited?: boolean }) {
  return (
    <span className="flex items-center gap-1.5">
      {edited && (
        <span className="rounded-full border border-[#4a3a20] px-1.5 py-0.5 text-[8.5px] uppercase tracking-[0.08em] text-accent">
          Corrected
        </span>
      )}
      <span className={classNames("font-mono text-[9.5px]", toneFor(value))}>
        {Math.round(value * 100)}%
      </span>
    </span>
  );
}

function FieldHead({ label, value, edited }: { label: string; value: number; edited?: boolean }) {
  return (
    <div className="mb-1 flex items-center justify-between gap-2">
      <span className="label mb-0">{label}</span>
      <Confidence value={value} edited={edited} />
    </div>
  );
}

export function InvoiceWorkspace() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<Mode>("paste");
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [draft, setDraft] = useState<DraftState | null>(null);
  const [source, setSource] = useState<"upload" | "paste">("paste");
  const [warnings, setWarnings] = useState<string[]>([]);
  const [rawCharacters, setRawCharacters] = useState(0);
  const [edited, setEdited] = useState<Set<string>>(new Set());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [extracting, setExtracting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ tone: "ok" | "error" | "info"; text: string } | null>(null);

  const subtotalCents = parseCents(draft?.subtotal ?? "0");
  const taxCents = parseCents(draft?.tax ?? "0");
  const totalCents = parseCents(draft?.total ?? "0");
  const lineSum = (draft?.lines ?? []).reduce(
    (sum, line) => sum + Math.round(parseQuantity(line.quantity) * parseCents(line.unitPrice)),
    0,
  );
  const mismatch = draft !== null && Math.abs(totalCents - (subtotalCents + taxCents)) > 1;
  const averageConfidence = draft
    ? Object.values(draft.confidence).reduce((sum, value) => sum + value, 0) /
      Object.values(draft.confidence).length
    : 0;

  function update<K extends keyof DraftState>(key: K, value: DraftState[K]) {
    setDraft((current) => (current ? { ...current, [key]: value } : current));
    setEdited((current) => new Set(current).add(String(key)));
    setErrors((current) => {
      if (!(String(key) in current)) return current;
      const next = { ...current };
      delete next[String(key)];
      return next;
    });
  }

  function updateLine(key: string, field: "description" | "quantity" | "unitPrice", value: string) {
    setDraft((current) =>
      current
        ? {
            ...current,
            lines: current.lines.map((line) =>
              line.key === key ? { ...line, [field]: value } : line,
            ),
          }
        : current,
    );
    setEdited((current) => new Set(current).add(`line:${key}:${field}`));
  }

  function reset() {
    setDraft(null);
    setWarnings([]);
    setErrors({});
    setStatus(null);
    setEdited(new Set());
    setText("");
    setFile(null);
    setRawCharacters(0);
    if (fileRef.current) fileRef.current.value = "";
  }

  async function handleExtract(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrors({});
    setStatus(null);

    if (mode === "pdf" && !file) {
      setStatus({ tone: "error", text: "Choose a text-based PDF first." });
      return;
    }
    if (mode === "paste" && text.trim().length < 60) {
      setStatus({ tone: "error", text: "Paste at least a few lines of the invoice." });
      return;
    }

    setExtracting(true);

    const body = new FormData();
    if (mode === "pdf" && file) body.append("file", file);
    if (mode === "paste") body.append("text", text);

    try {
      const response = await fetch("/api/demos/invoice-extractor/extract", {
        method: "POST",
        body,
      });
      const payload = (await response.json()) as { draft?: ExtractionDraft; error?: string };
      if (!response.ok || !payload.draft) {
        throw new Error(payload.error ?? "The invoice could not be read.");
      }

      setDraft(stateFromDraft(payload.draft));
      setWarnings(payload.draft.warnings);
      setRawCharacters(payload.draft.rawCharacters);
      setSource(mode === "pdf" ? "upload" : "paste");
      setEdited(new Set());
      setStatus({
        tone: "info",
        text: "Fields extracted. Check the low-confidence values before saving.",
      });
    } catch (caught) {
      setStatus({
        tone: "error",
        text: caught instanceof Error ? caught.message : "The invoice could not be read.",
      });
    } finally {
      setExtracting(false);
    }
  }

  async function handleSave() {
    if (!draft) return;
    setSaving(true);
    setErrors({});
    setStatus(null);

    try {
      const result = await saveExtractionAction({
        supplier: draft.supplier,
        invoiceNumber: draft.invoiceNumber,
        invoiceDate: draft.invoiceDate,
        dueDate: draft.dueDate,
        currency: draft.currency,
        subtotalCents,
        taxCents,
        totalCents,
        confidence: draft.confidence,
        source,
        lines: draft.lines
          .filter((line) => line.description.trim() || line.unitPrice.trim())
          .map((line) => ({
            description: line.description,
            quantity: parseQuantity(line.quantity),
            unitCents: parseCents(line.unitPrice),
          })),
      });

      if (!result.ok) {
        setErrors(result.errors);
        setStatus({
          tone: "error",
          text: result.errors.form ?? "Check the highlighted fields before saving.",
        });
        return;
      }

      setStatus({
        tone: "ok",
        text: `Saved ${draft.invoiceNumber} for ${formatCurrency(totalCents)}. Spend totals updated.`,
      });
      router.refresh();
    } catch {
      setStatus({ tone: "error", text: "The invoice could not be saved. Try again." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-6 flex flex-col gap-6">
      <section className="panel">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="font-display text-[18px] tracking-tight">New extraction</h2>
            <p className="mt-1 text-[11px] text-faint">
              Server-side text extraction, then a deterministic read of every field.
            </p>
          </div>
          <div className="flex border border-line p-0.5" role="group" aria-label="Invoice input">
            {(["paste", "pdf"] as const).map((option) => (
              <button
                key={option}
                type="button"
                aria-pressed={mode === option}
                onClick={() => {
                  setMode(option);
                  setStatus(null);
                }}
                className={`px-2.5 py-1 text-[10.5px] transition-colors ${
                  mode === option ? "bg-raised text-ink" : "text-muted hover:text-ink"
                }`}
              >
                {option === "paste" ? "Paste text" : "Upload PDF"}
              </button>
            ))}
          </div>
        </header>

        <form onSubmit={handleExtract} className="px-5 py-5">
          {mode === "pdf" ? (
            <div>
              <input
                ref={fileRef}
                id="invoice-file"
                type="file"
                accept="application/pdf,.pdf"
                className="sr-only"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              />
              <label
                htmlFor="invoice-file"
                className="flex cursor-pointer flex-col items-start gap-2 border border-dashed border-line-strong px-4 py-6 transition-colors hover:border-accent/60 hover:bg-raised/40"
              >
                <Upload className="size-4 text-faint" aria-hidden="true" />
                <span className="text-[12px] text-muted">
                  {file ? file.name : "Choose a text-based invoice PDF"}
                </span>
                <span className="text-[10px] leading-relaxed text-faint">
                  Up to 8 MB. Scanned PDFs need OCR — paste the text instead.
                </span>
              </label>
            </div>
          ) : (
            <div>
              <div className="mb-1 flex items-center justify-between gap-3">
                <label htmlFor="invoice-text" className="label mb-0">
                  Invoice text
                </label>
                <button
                  type="button"
                  className="text-[10px] text-accent transition-colors hover:text-accent-strong"
                  onClick={() => setText(SAMPLE_INVOICE_TEXT)}
                >
                  Load a sample invoice
                </button>
              </div>
              <textarea
                id="invoice-text"
                className="input min-h-[150px] resize-y font-mono text-[11px] leading-relaxed"
                value={text}
                onChange={(event) => setText(event.target.value)}
                placeholder="Paste the text from a supplier invoice — supplier, number, dates, line items and totals…"
                maxLength={30_000}
              />
              <p className="mt-1 text-right text-[9.5px] text-faint">{text.length}/30,000</p>
            </div>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="submit" className="btn btn-accent" disabled={extracting}>
              {extracting ? (
                <>
                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                  Reading invoice…
                </>
              ) : (
                <>
                  <FileSearch className="size-3.5" aria-hidden="true" />
                  Extract fields
                </>
              )}
            </button>
            {draft && (
              <button type="button" className="btn btn-ghost" onClick={reset}>
                <RotateCcw className="size-3.5" aria-hidden="true" />
                Start over
              </button>
            )}
            <span className="text-[10px] text-faint">Nothing is saved until you review and confirm.</span>
          </div>

          {status && (
            <p
              role="status"
              className={classNames(
                "mt-4 border px-3 py-2 text-[11px] leading-relaxed",
                status.tone === "error"
                  ? "border-[#4a2c26] bg-[#1d1311] text-danger"
                  : status.tone === "ok"
                    ? "border-[#2d4635] bg-[#111a14] text-ok"
                    : "border-[#4a3a20] bg-[#17140e] text-accent",
              )}
            >
              {status.text}
            </p>
          )}
        </form>
      </section>

      {!draft ? (
        <EmptyState
          icon={FileSearch}
          title="No invoice in review"
          description="Paste a supplier invoice or upload a text-based PDF. The extractor returns every field with a confidence score, and you decide what gets saved."
        />
      ) : (
        <section className="panel">
          <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <h2 className="font-display text-[18px] tracking-tight">Review extraction</h2>
              <p className="mt-1 text-[11px] text-faint">
                {rawCharacters.toLocaleString()} characters read · average confidence{" "}
                <span className={toneFor(averageConfidence)}>{Math.round(averageConfidence * 100)}%</span>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="chip">{Object.keys(edited).length} corrections</span>
              <button type="button" className="btn btn-accent" onClick={handleSave} disabled={saving}>
                <Save className="size-3.5" aria-hidden="true" />
                {saving ? "Saving…" : "Save invoice"}
              </button>
            </div>
          </header>

          <div className="px-5 py-5">
            {warnings.length > 0 && (
              <ul className="mb-5 space-y-1 border border-[#4a3a20] bg-[#17140e] px-3 py-2.5 text-[10.5px] leading-relaxed text-accent">
                {warnings.map((warning) => (
                  <li key={warning}>— {warning}</li>
                ))}
              </ul>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <FieldHead
                  label="Supplier"
                  value={draft.confidence.supplier}
                  edited={edited.has("supplier")}
                />
                <input
                  className="input"
                  value={draft.supplier}
                  onChange={(event) => update("supplier", event.target.value)}
                  aria-invalid={errors.supplier ? "true" : undefined}
                />
                {errors.supplier && <p className="mt-1 text-[10px] text-danger">{errors.supplier}</p>}
              </div>

              <div>
                <FieldHead
                  label="Invoice number"
                  value={draft.confidence.invoiceNumber}
                  edited={edited.has("invoiceNumber")}
                />
                <input
                  className="input font-mono"
                  value={draft.invoiceNumber}
                  onChange={(event) => update("invoiceNumber", event.target.value)}
                  aria-invalid={errors.invoiceNumber ? "true" : undefined}
                />
                {errors.invoiceNumber && (
                  <p className="mt-1 text-[10px] text-danger">{errors.invoiceNumber}</p>
                )}
              </div>

              <div>
                <FieldHead
                  label="Invoice date"
                  value={draft.confidence.invoiceDate}
                  edited={edited.has("invoiceDate")}
                />
                <input
                  type="date"
                  className="input"
                  value={draft.invoiceDate}
                  onChange={(event) => update("invoiceDate", event.target.value)}
                  aria-invalid={errors.invoiceDate ? "true" : undefined}
                />
                {errors.invoiceDate && (
                  <p className="mt-1 text-[10px] text-danger">{errors.invoiceDate}</p>
                )}
              </div>

              <div>
                <FieldHead
                  label="Due date"
                  value={draft.confidence.dueDate}
                  edited={edited.has("dueDate")}
                />
                <input
                  type="date"
                  className="input"
                  value={draft.dueDate}
                  onChange={(event) => update("dueDate", event.target.value)}
                  aria-invalid={errors.dueDate ? "true" : undefined}
                />
                {errors.dueDate && <p className="mt-1 text-[10px] text-danger">{errors.dueDate}</p>}
              </div>
            </div>

            <div className="mt-6 border-t border-line pt-5">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-[16px] tracking-tight">Line items</h3>
                <Confidence value={draft.confidence.lines} />
              </div>

              <div className="mt-3 flex flex-col gap-2">
                {draft.lines.map((line, index) => {
                  const lineTotal = Math.round(
                    parseQuantity(line.quantity) * parseCents(line.unitPrice),
                  );

                  return (
                    <div key={line.key} className="border border-line bg-canvas/40 p-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="label mb-0">Line {String(index + 1).padStart(2, "0")}</span>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] text-muted">
                            {formatCurrency(lineTotal)}
                          </span>
                          <button
                            type="button"
                            className="btn btn-ghost size-6 px-0 text-faint hover:text-danger"
                            onClick={() => {
                              setDraft((current) =>
                                current
                                  ? {
                                      ...current,
                                      lines:
                                        current.lines.length > 1
                                          ? current.lines.filter((candidate) => candidate.key !== line.key)
                                          : current.lines,
                                    }
                                  : current,
                              );
                              setEdited((current) => new Set(current).add("lines"));
                            }}
                            aria-label={`Remove line ${index + 1}`}
                          >
                            <Trash2 className="size-3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1fr)_4.5rem_6.5rem]">
                        <input
                          aria-label={`Description for line ${index + 1}`}
                          className="input col-span-2 sm:col-span-1"
                          value={line.description}
                          onChange={(event) => updateLine(line.key, "description", event.target.value)}
                          placeholder="Item description"
                        />
                        <input
                          aria-label={`Quantity for line ${index + 1}`}
                          className="input text-right"
                          inputMode="decimal"
                          value={line.quantity}
                          onChange={(event) => updateLine(line.key, "quantity", event.target.value)}
                          placeholder="Qty"
                        />
                        <div className="relative">
                          <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[11px] text-faint">
                            $
                          </span>
                          <input
                            aria-label={`Unit price for line ${index + 1}`}
                            className="input pl-5 text-right"
                            inputMode="decimal"
                            value={line.unitPrice}
                            onChange={(event) => updateLine(line.key, "unitPrice", event.target.value)}
                            placeholder="0.00"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                className="btn btn-outline mt-3"
                onClick={() => {
                  setDraft((current) =>
                    current
                      ? {
                          ...current,
                          lines: [
                            ...current.lines,
                            { key: lineKey(), description: "", quantity: "1", unitPrice: "" },
                          ],
                        }
                      : current,
                  );
                  setEdited((current) => new Set(current).add("lines"));
                }}
              >
                <Plus className="size-3.5" aria-hidden="true" />
                Add line
              </button>
              {errors.lines && <p className="mt-2 text-[10.5px] text-danger">{errors.lines}</p>}
            </div>

            <div className="mt-6 grid gap-4 border-t border-line pt-5 sm:grid-cols-3">
              <div>
                <FieldHead
                  label="Subtotal"
                  value={draft.confidence.subtotal}
                  edited={edited.has("subtotal")}
                />
                <div className="relative">
                  <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[11px] text-faint">
                    $
                  </span>
                  <input
                    className="input pl-5 text-right"
                    inputMode="decimal"
                    value={draft.subtotal}
                    onChange={(event) => update("subtotal", event.target.value)}
                  />
                </div>
                {errors.subtotalCents && (
                  <p className="mt-1 text-[10px] text-danger">{errors.subtotalCents}</p>
                )}
              </div>

              <div>
                <FieldHead label="Tax" value={draft.confidence.tax} edited={edited.has("tax")} />
                <div className="relative">
                  <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[11px] text-faint">
                    $
                  </span>
                  <input
                    className="input pl-5 text-right"
                    inputMode="decimal"
                    value={draft.tax}
                    onChange={(event) => update("tax", event.target.value)}
                  />
                </div>
                {errors.taxCents && (
                  <p className="mt-1 text-[10px] text-danger">{errors.taxCents}</p>
                )}
              </div>

              <div>
                <FieldHead
                  label="Total"
                  value={draft.confidence.total}
                  edited={edited.has("total")}
                />
                <div className="relative">
                  <span className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[11px] text-faint">
                    $
                  </span>
                  <input
                    className="input pl-5 text-right"
                    inputMode="decimal"
                    value={draft.total}
                    onChange={(event) => update("total", event.target.value)}
                  />
                </div>
                {errors.totalCents && (
                  <p className="mt-1 text-[10px] text-danger">{errors.totalCents}</p>
                )}
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[10px] leading-relaxed text-faint">
                Line items total {formatCurrency(lineSum)}.
                {mismatch && (
                  <span className="ml-1 text-accent">
                    Total does not equal subtotal + tax — check before saving.
                  </span>
                )}
              </p>
              <div className="flex items-center gap-2">
                <label htmlFor="invoice-currency" className="sr-only">
                  Currency
                </label>
                <select
                  id="invoice-currency"
                  className="input h-9 w-24"
                  value={draft.currency}
                  onChange={(event) => update("currency", event.target.value)}
                >
                  <option value="USD">USD</option>
                  <option value="EUR">EUR</option>
                  <option value="GBP">GBP</option>
                </select>
                <button type="button" className="btn btn-accent" onClick={handleSave} disabled={saving}>
                  <Check className="size-3.5" aria-hidden="true" />
                  {saving ? "Saving…" : "Save invoice"}
                </button>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
