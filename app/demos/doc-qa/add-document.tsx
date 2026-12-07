"use client";

import { useRef, useState } from "react";
import { Check, Loader2, Plus, Upload } from "lucide-react";
import type { DocumentSummary } from "@/lib/types";

type Mode = "pdf" | "text";

const PDF_STAGES = ["Uploading the PDF", "Extracting and cleaning text", "Chunking and indexing"];
const TEXT_STAGES = ["Preparing the text", "Splitting into passages", "Indexing for retrieval"];

export function AddDocument({ onAdded }: { onAdded: (document: DocumentSummary) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<Mode>("pdf");
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [pending, setPending] = useState(false);
  const [stage, setStage] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const stages = mode === "pdf" ? PDF_STAGES : TEXT_STAGES;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (mode === "pdf" && !file) {
      setError("Choose a PDF before indexing.");
      return;
    }

    if (mode === "text" && text.trim().length < 120) {
      setError("Paste at least a paragraph — 120 characters minimum.");
      return;
    }

    setPending(true);
    setStage(0);

    const timer = window.setInterval(() => {
      setStage((current) => Math.min(current + 1, 2));
    }, 700);

    const body = new FormData();
    if (mode === "pdf" && file) body.append("file", file);
    if (mode === "text") body.append("text", text);
    if (title.trim()) body.append("title", title.trim());

    try {
      const response = await fetch("/api/demos/doc-qa/documents", {
        method: "POST",
        body,
      });
      const payload = (await response.json()) as {
        document?: DocumentSummary;
        error?: string;
      };

      if (!response.ok || !payload.document) {
        throw new Error(payload.error ?? "The document could not be indexed.");
      }

      setSuccess(
        `Indexed ${payload.document.chunkCount} passages from “${payload.document.title}”.`,
      );
      setFile(null);
      setText("");
      setTitle("");
      if (inputRef.current) inputRef.current.value = "";
      onAdded(payload.document);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The document could not be indexed.");
    } finally {
      window.clearInterval(timer);
      setPending(false);
      setStage(0);
    }
  }

  return (
    <details className="panel group">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2">
          <span className="flex size-6 items-center justify-center border border-line text-faint">
            <Plus className="size-3.5" aria-hidden="true" />
          </span>
          <span>
            <span className="block font-display text-[15px] leading-tight tracking-tight">
              Add a document
            </span>
            <span className="mt-0.5 block text-[10px] text-faint">PDF or pasted text</span>
          </span>
        </span>
        <span className="text-[10px] text-faint transition-transform group-open:rotate-45">+</span>
      </summary>

      <form onSubmit={handleSubmit} className="border-t border-line px-4 py-4">
        <div className="flex border border-line p-0.5" role="group" aria-label="Document type">
          {(["pdf", "text"] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={mode === option}
              onClick={() => {
                setMode(option);
                setError(null);
                setSuccess(null);
              }}
              className={`flex-1 px-2 py-1 text-[10.5px] transition-colors ${
                mode === option ? "bg-raised text-ink" : "text-muted hover:text-ink"
              }`}
            >
              {option === "pdf" ? "Upload PDF" : "Paste text"}
            </button>
          ))}
        </div>

        <div className="mt-3">
          <label htmlFor="doc-title" className="label">
            Title <span className="normal-case tracking-normal text-faint">(optional)</span>
          </label>
          <input
            id="doc-title"
            className="input"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder={mode === "pdf" ? "Falls back to the file name" : "Falls back to the first line"}
            maxLength={120}
            disabled={pending}
          />
        </div>

        {mode === "pdf" ? (
          <div className="mt-3">
            <span className="label">PDF file</span>
            <input
              ref={inputRef}
              id="doc-file"
              type="file"
              accept="application/pdf,.pdf"
              className="sr-only"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              disabled={pending}
            />
            <label
              htmlFor="doc-file"
              className="flex cursor-pointer flex-col items-start gap-1.5 border border-dashed border-line-strong px-3 py-4 transition-colors hover:border-accent/60 hover:bg-raised/40"
            >
              <Upload className="size-4 text-faint" aria-hidden="true" />
              <span className="text-[11px] text-muted">
                {file ? file.name : "Choose a PDF up to 8 MB"}
              </span>
              <span className="text-[9.5px] text-faint">
                Text is extracted on the server. Scanned PDFs need OCR — paste the text instead.
              </span>
            </label>
          </div>
        ) : (
          <div className="mt-3">
            <label htmlFor="doc-text" className="label">
              Document text
            </label>
            <textarea
              id="doc-text"
              className="input min-h-[120px] resize-y"
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="Paste a policy, contract excerpt or runbook…"
              maxLength={40_000}
              disabled={pending}
            />
            <p className="mt-1 text-right text-[9.5px] text-faint">{text.length}/40,000</p>
          </div>
        )}

        {error && (
          <p role="alert" className="mt-3 border border-[#4a2c26] bg-[#1d1311] px-2.5 py-2 text-[10.5px] leading-relaxed text-danger">
            {error}
          </p>
        )}

        {success && (
          <p
            role="status"
            className="mt-3 flex items-start gap-1.5 border border-[#2d4635] bg-[#111a14] px-2.5 py-2 text-[10.5px] leading-relaxed text-ok"
          >
            <Check className="mt-0.5 size-3 shrink-0" aria-hidden="true" />
            {success}
          </p>
        )}

        <button type="submit" className="btn btn-accent mt-3 w-full" disabled={pending}>
          {pending ? "Indexing…" : "Index document"}
        </button>

        {pending && (
          <ul className="mt-3 space-y-1.5" aria-live="polite">
            {stages.map((label, index) => (
              <li
                key={label}
                className={`flex items-center gap-2 text-[10px] ${
                  index <= stage ? "text-muted" : "text-faint/60"
                }`}
              >
                {index < stage ? (
                  <Check className="size-2.5 text-accent" aria-hidden="true" />
                ) : index === stage ? (
                  <Loader2 className="size-2.5 animate-spin text-accent" aria-hidden="true" />
                ) : (
                  <span className="size-2.5" aria-hidden="true" />
                )}
                {label}
              </li>
            ))}
          </ul>
        )}
      </form>
    </details>
  );
}
