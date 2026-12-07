"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Plus, Printer, Save, Trash2 } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { StatusPill } from "@/components/ui/status-pill";
import { classNames, formatCurrency, formatDate } from "@/lib/format";
import { centsToInput, computeQuoteTotals, parseCents, parseQuantity } from "@/lib/quote-math";
import {
  validateQuoteDraft,
  type QuoteDraft,
  type QuoteDraftItem,
  type SaveQuotePayload,
} from "@/lib/quote-validation";
import type { QuoteRecord, QuoteStatus } from "@/lib/types";
import { saveQuoteAction } from "./actions";
import { QuoteSheet } from "./quote-sheet";

const STATUS_META: Record<QuoteStatus, { label: string; tone: "neutral" | "accent" | "positive" }> = {
  draft: { label: "Draft", tone: "neutral" },
  sent: { label: "Sent", tone: "accent" },
  accepted: { label: "Accepted", tone: "positive" },
};

function isoDate(offsetDays = 0): string {
  return new Date(Date.now() + offsetDays * 86_400_000).toISOString().slice(0, 10);
}

function newItemKey(): string {
  return `line-${Math.random().toString(36).slice(2, 9)}`;
}

function blankRow(): QuoteDraftItem {
  return { key: newItemKey(), description: "", quantity: "1", unitPrice: "" };
}

function emptyDraft(): QuoteDraft {
  return {
    clientName: "",
    clientCompany: "",
    clientEmail: "",
    clientAddress: "",
    issueDate: isoDate(),
    validUntil: isoDate(30),
    taxRate: "0",
    discountKind: "none",
    discountValue: "0",
    notes: "",
    status: "draft",
    items: [blankRow()],
  };
}

function draftFromQuote(quote: QuoteRecord): QuoteDraft {
  return {
    clientName: quote.clientName,
    clientCompany: quote.clientCompany,
    clientEmail: quote.clientEmail,
    clientAddress: quote.clientAddress,
    issueDate: quote.issueDate.slice(0, 10),
    validUntil: quote.validUntil.slice(0, 10),
    taxRate: String(quote.taxRate),
    discountKind: quote.discountKind,
    discountValue: String(quote.discountValue),
    notes: quote.notes,
    status: quote.status,
    items: quote.items.map((item, index) => ({
      key: `saved-${quote.id}-${item.id ?? index}`,
      description: item.description,
      quantity: String(item.quantity),
      unitPrice: centsToInput(item.unitCents),
    })),
  };
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;

  return (
    <p id={id} role="alert" className="mt-1 text-[10px] leading-snug text-danger">
      {message}
    </p>
  );
}

export function QuoteWorkspace({
  savedQuotes,
  nextNumber,
}: {
  savedQuotes: QuoteRecord[];
  nextNumber: string;
}) {
  const router = useRouter();
  const initial = savedQuotes[0] ?? null;

  const [editingId, setEditingId] = useState<number | null>(initial?.id ?? null);
  const [quoteNumber, setQuoteNumber] = useState(initial?.number ?? nextNumber);
  const [draft, setDraft] = useState<QuoteDraft>(() =>
    initial ? draftFromQuote(initial) : emptyDraft(),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [status, setStatus] = useState<{ tone: "ok" | "error" | "info"; text: string } | null>(
    null,
  );

  const taxRate = Number(draft.taxRate) || 0;
  const discountValue = Number(draft.discountValue) || 0;

  const totals = computeQuoteTotals(
    draft.items.map((item) => ({
      quantity: parseQuantity(item.quantity),
      unitCents: parseCents(item.unitPrice),
    })),
    taxRate,
    draft.discountKind,
    discountValue,
  );

  const errorCount = Object.keys(errors).length;

  function clearError(key: string) {
    setErrors((current) => {
      if (!(key in current)) return current;
      const next = { ...current };
      delete next[key];
      return next;
    });
  }

  function setField<K extends keyof QuoteDraft>(field: K, value: QuoteDraft[K]) {
    setDraft((current) => ({ ...current, [field]: value }));
    clearError(String(field));
    setDirty(true);
  }

  function updateItem(key: string, field: "description" | "quantity" | "unitPrice", value: string) {
    setDraft((current) => ({
      ...current,
      items: current.items.map((item) => (item.key === key ? { ...item, [field]: value } : item)),
    }));
    clearError(`item:${key}:${field}`);
    setDirty(true);
  }

  function addItem() {
    setDraft((current) => ({ ...current, items: [...current.items, blankRow()] }));
    setDirty(true);
  }

  function removeItem(key: string) {
    setDraft((current) => {
      const items = current.items.filter((item) => item.key !== key);
      return { ...current, items: items.length > 0 ? items : [blankRow()] };
    });
    setErrors((current) =>
      Object.fromEntries(
        Object.entries(current).filter(([errorKey]) => !errorKey.startsWith(`item:${key}:`)),
      ),
    );
    setDirty(true);
  }

  function focusFirstError() {
    window.setTimeout(() => {
      document.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus();
    }, 40);
  }

  function startNew() {
    setEditingId(null);
    setQuoteNumber(nextNumber);
    setDraft(emptyDraft());
    setErrors({});
    setDirty(false);
    setStatus({ tone: "info", text: "New quote started — the number is assigned when you save." });
  }

  function loadQuote(quote: QuoteRecord) {
    setEditingId(quote.id);
    setQuoteNumber(quote.number);
    setDraft(draftFromQuote(quote));
    setErrors({});
    setDirty(false);
    setStatus({ tone: "info", text: `Loaded ${quote.number} for editing.` });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function mapServerErrors(serverErrors: Record<string, string>): Record<string, string> {
    const mapped: Record<string, string> = {};

    for (const [key, message] of Object.entries(serverErrors)) {
      const itemMatch = /^items\.(\d+)\.(description|quantity|unitPrice)$/.exec(key);

      if (itemMatch) {
        const item = draft.items[Number(itemMatch[1])];
        if (item) mapped[`item:${item.key}:${itemMatch[2]}`] = message;
        continue;
      }

      mapped[key] = message;
    }

    return mapped;
  }

  async function handleSave() {
    const nextErrors = validateQuoteDraft(draft, totals);

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setStatus({ tone: "error", text: "Check the highlighted fields before saving." });
      focusFirstError();
      return;
    }

    const payload: SaveQuotePayload = {
      id: editingId,
      clientName: draft.clientName.trim(),
      clientCompany: draft.clientCompany.trim(),
      clientEmail: draft.clientEmail.trim(),
      clientAddress: draft.clientAddress.trim(),
      issueDate: draft.issueDate,
      validUntil: draft.validUntil,
      taxRate,
      discountKind: draft.discountKind,
      discountValue,
      notes: draft.notes.trim(),
      status: draft.status,
      items: draft.items
        .filter(
          (item) => item.description.trim() || item.quantity.trim() || item.unitPrice.trim(),
        )
        .map((item) => ({
          description: item.description.trim(),
          quantity: parseQuantity(item.quantity),
          unitCents: parseCents(item.unitPrice),
        })),
    };

    setSaving(true);
    setStatus(null);

    try {
      const result = await saveQuoteAction(payload);

      if (!result.ok) {
        setErrors(mapServerErrors(result.errors));
        setStatus({
          tone: "error",
          text: result.errors.form ?? "The quote could not be saved.",
        });
        focusFirstError();
        return;
      }

      setErrors({});
      setEditingId(result.quote.id);
      setQuoteNumber(result.quote.number);
      setDirty(false);
      setStatus({
        tone: "ok",
        text: `Saved ${result.quote.number} · ${formatCurrency(result.quote.totalCents)}.`,
      });
      router.refresh();
    } catch {
      setStatus({ tone: "error", text: "The quote could not be saved. Try again." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="no-print mt-6 mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div>
          <p className="eyebrow">Editing</p>
          <p className="mt-1 font-mono text-[11.5px] text-ink">
            {quoteNumber}
            {editingId ? "" : " · assigned on save"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {dirty && <span className="text-[10px] text-accent">Unsaved changes</span>}
          <button type="button" className="btn btn-ghost" onClick={startNew}>
            <Plus className="size-3.5" aria-hidden="true" />
            New quote
          </button>
          <button type="button" className="btn btn-outline" onClick={() => window.print()}>
            <Printer className="size-3.5" aria-hidden="true" />
            Print / Save as PDF
          </button>
          <button type="button" className="btn btn-accent" onClick={handleSave} disabled={saving}>
            <Save className="size-3.5" aria-hidden="true" />
            {saving ? "Saving…" : "Save quote"}
          </button>
        </div>
      </div>

      {status && (
        <div
          role="status"
          className={classNames(
            "no-print mb-5 border px-4 py-2.5 text-[11.5px] leading-relaxed",
            status.tone === "error"
              ? "border-[#4a2c26] bg-[#1d1311] text-danger"
              : status.tone === "ok"
                ? "border-[#2d4635] bg-[#111a14] text-ok"
                : "border-[#4a3a20] bg-[#17140e] text-accent",
          )}
        >
          {status.text}
        </div>
      )}

      <div className="print-layout grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.92fr)]">
        <div className="no-print flex min-w-0 flex-col gap-5">
          {errorCount > 0 && (
            <div role="alert" className="border border-[#4a2c26] bg-[#1d1311] px-4 py-3">
              <p className="text-[11.5px] text-danger">
                Fix {errorCount} {errorCount === 1 ? "field" : "fields"} before saving:
              </p>
              <ul className="mt-1.5 space-y-0.5 text-[10.5px] leading-relaxed text-danger/80">
                {Array.from(new Set(Object.values(errors)))
                  .slice(0, 4)
                  .map((message) => (
                    <li key={message}>— {message}</li>
                  ))}
              </ul>
            </div>
          )}

          <Panel
            title="Client"
            caption="These details print on the quotation exactly as entered."
            bodyClassName="px-5 py-5"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="clientName" className="label">
                  Contact name *
                </label>
                <input
                  id="clientName"
                  className="input"
                  value={draft.clientName}
                  onChange={(event) => setField("clientName", event.target.value)}
                  placeholder="Marcus Bell"
                  aria-invalid={errors.clientName ? "true" : undefined}
                  aria-describedby={errors.clientName ? "error-clientName" : undefined}
                  autoComplete="off"
                />
                <FieldError id="error-clientName" message={errors.clientName} />
              </div>

              <div>
                <label htmlFor="clientCompany" className="label">
                  Company
                </label>
                <input
                  id="clientCompany"
                  className="input"
                  value={draft.clientCompany}
                  onChange={(event) => setField("clientCompany", event.target.value)}
                  placeholder="Halcyon Freight Co."
                  autoComplete="off"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="clientEmail" className="label">
                  Email *
                </label>
                <input
                  id="clientEmail"
                  type="email"
                  className="input"
                  value={draft.clientEmail}
                  onChange={(event) => setField("clientEmail", event.target.value)}
                  placeholder="marcus.bell@halcyonfreight.example"
                  aria-invalid={errors.clientEmail ? "true" : undefined}
                  aria-describedby={errors.clientEmail ? "error-clientEmail" : undefined}
                  autoComplete="off"
                />
                <FieldError id="error-clientEmail" message={errors.clientEmail} />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="clientAddress" className="label">
                  Site address
                </label>
                <textarea
                  id="clientAddress"
                  className="input min-h-[72px] resize-y"
                  value={draft.clientAddress}
                  onChange={(event) => setField("clientAddress", event.target.value)}
                  placeholder={"Waalhaven Z.z. 21\n3089 JH Rotterdam, NL"}
                />
              </div>

              <div>
                <label htmlFor="issueDate" className="label">
                  Issue date *
                </label>
                <input
                  id="issueDate"
                  type="date"
                  className="input"
                  value={draft.issueDate}
                  onChange={(event) => setField("issueDate", event.target.value)}
                  aria-invalid={errors.issueDate ? "true" : undefined}
                  aria-describedby={errors.issueDate ? "error-issueDate" : undefined}
                />
                <FieldError id="error-issueDate" message={errors.issueDate} />
              </div>

              <div>
                <label htmlFor="validUntil" className="label">
                  Valid until *
                </label>
                <input
                  id="validUntil"
                  type="date"
                  className="input"
                  value={draft.validUntil}
                  onChange={(event) => setField("validUntil", event.target.value)}
                  aria-invalid={errors.validUntil ? "true" : undefined}
                  aria-describedby={errors.validUntil ? "error-validUntil" : undefined}
                />
                <FieldError id="error-validUntil" message={errors.validUntil} />
              </div>
            </div>
          </Panel>

          <Panel
            title="Line items"
            caption="Quantities are multiplied by the unit price. Totals update as you type."
            action={<span className="chip">{draft.items.length} rows</span>}
            bodyClassName="px-5 py-5"
          >
            <div className="flex flex-col gap-2">
              {draft.items.map((item, index) => {
                const lineTotal = Math.round(
                  parseQuantity(item.quantity) * parseCents(item.unitPrice),
                );
                const descriptionError = errors[`item:${item.key}:description`];
                const quantityError = errors[`item:${item.key}:quantity`];
                const priceError = errors[`item:${item.key}:unitPrice`];

                return (
                  <div key={item.key} className="border border-line bg-canvas/40 p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="label mb-0">Line {String(index + 1).padStart(2, "0")}</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] text-muted">
                          {formatCurrency(lineTotal)}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeItem(item.key)}
                          aria-label={`Remove line ${index + 1}`}
                          className="btn btn-ghost size-6 px-0 text-faint hover:text-danger"
                        >
                          <Trash2 className="size-3" aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1fr)_4rem_6.5rem]">
                      <div className="col-span-2 sm:col-span-1">
                        <label htmlFor={`item-${item.key}-description`} className="sr-only">
                          Description for line {index + 1}
                        </label>
                        <input
                          id={`item-${item.key}-description`}
                          className="input"
                          value={item.description}
                          onChange={(event) =>
                            updateItem(item.key, "description", event.target.value)
                          }
                          placeholder="Description of work or material"
                          aria-invalid={descriptionError ? "true" : undefined}
                        />
                        <FieldError
                          id={`error-item-${item.key}-description`}
                          message={descriptionError}
                        />
                      </div>

                      <div>
                        <label htmlFor={`item-${item.key}-quantity`} className="sr-only">
                          Quantity for line {index + 1}
                        </label>
                        <input
                          id={`item-${item.key}-quantity`}
                          className="input text-right"
                          inputMode="decimal"
                          value={item.quantity}
                          onChange={(event) => updateItem(item.key, "quantity", event.target.value)}
                          placeholder="Qty"
                          aria-invalid={quantityError ? "true" : undefined}
                        />
                        <FieldError
                          id={`error-item-${item.key}-quantity`}
                          message={quantityError}
                        />
                      </div>

                      <div>
                        <label htmlFor={`item-${item.key}-unitPrice`} className="sr-only">
                          Unit price for line {index + 1}
                        </label>
                        <div className="relative">
                          <span
                            className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[11px] text-faint"
                            aria-hidden="true"
                          >
                            $
                          </span>
                          <input
                            id={`item-${item.key}-unitPrice`}
                            className="input pl-5 text-right"
                            inputMode="decimal"
                            value={item.unitPrice}
                            onChange={(event) =>
                              updateItem(item.key, "unitPrice", event.target.value)
                            }
                            placeholder="0.00"
                            aria-invalid={priceError ? "true" : undefined}
                          />
                        </div>
                        <FieldError id={`error-item-${item.key}-unitPrice`} message={priceError} />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <button type="button" className="btn btn-outline mt-3" onClick={addItem}>
              <Plus className="size-3.5" aria-hidden="true" />
              Add line item
            </button>

            {errors.items && (
              <p role="alert" className="mt-2 text-[10.5px] text-danger">
                {errors.items}
              </p>
            )}
          </Panel>

          <div className="grid gap-5 sm:grid-cols-2">
            <Panel title="Tax & discount" bodyClassName="px-5 py-5">
              <div>
                <label htmlFor="taxRate" className="label">
                  Tax rate
                </label>
                <div className="relative">
                  <input
                    id="taxRate"
                    className="input pr-7"
                    inputMode="decimal"
                    value={draft.taxRate}
                    onChange={(event) => setField("taxRate", event.target.value)}
                    aria-invalid={errors.taxRate ? "true" : undefined}
                  />
                  <span
                    className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-faint"
                    aria-hidden="true"
                  >
                    %
                  </span>
                </div>
                <FieldError id="error-taxRate" message={errors.taxRate} />
                <p className="mt-1 text-[9.5px] leading-relaxed text-faint">
                  Applied to the subtotal after any discount.
                </p>
              </div>

              <div className="mt-4">
                <label htmlFor="discountKind" className="label">
                  Discount
                </label>
                <div className="flex gap-2">
                  <select
                    id="discountKind"
                    className="input"
                    value={draft.discountKind}
                    onChange={(event) => {
                      setField("discountKind", event.target.value as QuoteDraft["discountKind"]);
                      if (event.target.value === "none") setField("discountValue", "0");
                    }}
                  >
                    <option value="none">None</option>
                    <option value="percent">Percentage</option>
                    <option value="fixed">Fixed amount</option>
                  </select>

                  {draft.discountKind !== "none" && (
                    <div className="relative w-28 shrink-0">
                      <span
                        className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-[11px] text-faint"
                        aria-hidden="true"
                      >
                        {draft.discountKind === "percent" ? "%" : "$"}
                      </span>
                      <input
                        aria-label={draft.discountKind === "percent" ? "Discount percent" : "Discount amount"}
                        className="input pl-5 text-right"
                        inputMode="decimal"
                        value={draft.discountValue}
                        onChange={(event) => setField("discountValue", event.target.value)}
                        aria-invalid={errors.discountValue ? "true" : undefined}
                      />
                    </div>
                  )}
                </div>
                <FieldError id="error-discountValue" message={errors.discountValue} />
              </div>
            </Panel>

            <Panel title="Notes & status" bodyClassName="px-5 py-5">
              <label htmlFor="notes" className="label">
                Terms, access and exclusions
              </label>
              <textarea
                id="notes"
                className="input min-h-[92px] resize-y"
                value={draft.notes}
                onChange={(event) => setField("notes", event.target.value)}
                maxLength={1200}
                placeholder="Payment terms, site access, what the quote excludes…"
              />
              <p className="mt-1 text-right text-[9px] text-faint">{draft.notes.length}/1200</p>

              <div className="mt-3">
                <label htmlFor="quoteStatus" className="label">
                  Quote status
                </label>
                <select
                  id="quoteStatus"
                  className="input"
                  value={draft.status}
                  onChange={(event) => setField("status", event.target.value as QuoteStatus)}
                >
                  <option value="draft">Draft</option>
                  <option value="sent">Sent to client</option>
                  <option value="accepted">Accepted</option>
                </select>
              </div>
            </Panel>
          </div>

          <div className="z-20 mt-4 flex flex-wrap items-center justify-between gap-3 border border-line bg-canvas/95 px-4 py-3 backdrop-blur sm:sticky sm:bottom-3 sm:mt-0">
            <div className="flex items-baseline gap-3">
              <span className="eyebrow">Total</span>
              <span className="font-display text-[24px] leading-none tracking-tight">
                {formatCurrency(totals.totalCents)}
              </span>
              <span className="hidden text-[10px] text-faint sm:inline">
                after {formatCurrency(totals.discountCents)} discount
              </span>
            </div>
            <button
              type="button"
              className="btn btn-accent"
              onClick={handleSave}
              disabled={saving}
            >
              {saving ? "Saving…" : "Save quote"}
            </button>
          </div>

          <Panel
            title="Saved quotes"
            caption="Read from SQLite. Open one to edit, reprint or save a revision."
            action={<span className="chip">{savedQuotes.length}</span>}
            bodyClassName="p-0"
            className="no-print"
          >
            {savedQuotes.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon={FileText}
                  title="No saved quotes yet"
                  description="Fill in the form and save — the quote gets a number from the database and appears here."
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-[11px]">
                  <thead>
                    <tr className="border-b border-line text-faint">
                      <th scope="col" className="eyebrow px-4 py-2.5 font-semibold">Number</th>
                      <th scope="col" className="eyebrow px-3 py-2.5 font-semibold">Client</th>
                      <th scope="col" className="eyebrow hidden px-3 py-2.5 font-semibold sm:table-cell">Issued</th>
                      <th scope="col" className="eyebrow px-3 py-2.5 text-right font-semibold">Total</th>
                      <th scope="col" className="eyebrow px-3 py-2.5 text-right font-semibold">Status</th>
                      <th scope="col" className="relative px-4 py-2.5 text-right font-semibold">
                        <span className="sr-only">Open quote</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {savedQuotes.map((quote) => (
                      <tr
                        key={quote.id}
                        className={`border-b border-line/60 last:border-0 hover:bg-raised/40 ${
                          quote.id === editingId ? "bg-raised" : ""
                        }`}
                      >
                        <td className="px-4 py-2.5 font-mono text-[10.5px] text-ink">
                          {quote.number}
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="text-muted">{quote.clientCompany || quote.clientName}</span>
                          <span className="mt-0.5 block text-[9.5px] text-faint">
                            {quote.clientName}
                          </span>
                        </td>
                        <td className="hidden px-3 py-2.5 text-muted sm:table-cell">
                          {formatDate(quote.issueDate, "short")}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-ink">
                          {formatCurrency(quote.totalCents)}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <StatusPill tone={STATUS_META[quote.status].tone}>
                            {STATUS_META[quote.status].label}
                          </StatusPill>
                        </td>
                        <td className="px-4 py-2.5 text-right">
                          <button
                            type="button"
                            className="text-[10px] text-muted transition-colors hover:text-accent"
                            onClick={() => loadQuote(quote)}
                          >
                            Open
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>

        <div className="print-page min-w-0">
          <div className="no-print mb-3 flex items-center justify-between gap-2">
            <span className="eyebrow">Live preview · A4</span>
            <span className="text-[10px] text-faint">Print dialog → Save as PDF</span>
          </div>

          <QuoteSheet
            number={quoteNumber}
            clientName={draft.clientName}
            clientCompany={draft.clientCompany}
            clientEmail={draft.clientEmail}
            clientAddress={draft.clientAddress}
            issueDate={draft.issueDate}
            validUntil={draft.validUntil}
            items={draft.items}
            totals={totals}
            taxRate={taxRate}
            discountKind={draft.discountKind}
            discountValue={discountValue}
            notes={draft.notes}
          />

          <p className="no-print mt-3 text-[10px] leading-relaxed text-faint">
            The print stylesheet hides the app shell, the form and this note — only the sheet above
            reaches the PDF.
          </p>
        </div>
      </div>
    </div>
  );
}
