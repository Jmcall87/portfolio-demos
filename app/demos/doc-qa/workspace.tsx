"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, FileSearch, Loader2, Send, ShieldAlert } from "lucide-react";
import { Panel } from "@/components/ui/panel";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate } from "@/lib/format";
import type { DocumentSummary, RetrievedChunk } from "@/lib/types";
import { AddDocument } from "./add-document";

interface CorpusStats {
  documentCount: number;
  chunkCount: number;
  wordCount: number;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources: RetrievedChunk[];
  provider?: string;
  model?: string;
  latencyMs?: number;
  fallbackReason?: string | null;
  error?: boolean;
}

const SUGGESTIONS = [
  "What is the notice period for termination?",
  "How fast do you respond to a P1 incident?",
  "Do you sign BAAs, and how is PHI protected?",
  "Why did the August billing outage happen?",
  "How are refunds approved?",
];

function CitedText({ text, onCite }: { text: string; onCite: (index: number) => void }) {
  const parts = text.split(/(\[\d+\])/g);

  return (
    <>
      {parts.map((part, index) => {
        const match = /^\[(\d+)\]$/.exec(part);

        if (match) {
          const number = Number(match[1]);
          return (
            <button
              key={index}
              type="button"
              onClick={() => onCite(number)}
              aria-label={`Jump to source ${number}`}
              className="mx-0.5 inline-flex h-[15px] min-w-[15px] -translate-y-[2px] items-center justify-center rounded-[2px] border border-[#4a3a20] bg-[#1a150d] px-1 align-baseline font-mono text-[8.5px] leading-none text-accent transition-colors hover:bg-[#241c10]"
            >
              {number}
            </button>
          );
        }

        return <span key={index}>{part}</span>;
      })}
    </>
  );
}

function AnswerBody({
  content,
  onCite,
}: {
  content: string;
  onCite: (index: number) => void;
}) {
  const blocks = content.split(/\n{2,}/).filter((block) => block.trim().length > 0);

  return (
    <div className="flex flex-col gap-3">
      {blocks.map((block, blockIndex) => {
        const lines = block.split("\n").filter((line) => line.trim().length > 0);
        const isBulletList = lines.length > 0 && lines.every((line) => line.startsWith("- "));

        if (isBulletList) {
          return (
            <ul key={blockIndex} className="flex flex-col gap-2">
              {lines.map((line, lineIndex) => (
                <li key={lineIndex} className="flex gap-2.5">
                  <span
                    className="mt-[7px] size-1 shrink-0 rounded-full bg-accent"
                    aria-hidden="true"
                  />
                  <span>
                    <CitedText text={line.slice(2)} onCite={onCite} />
                  </span>
                </li>
              ))}
            </ul>
          );
        }

        return (
          <p key={blockIndex}>
            <CitedText text={block} onCite={onCite} />
          </p>
        );
      })}
    </div>
  );
}

function RetrievalProgress({ stage, totalChunks }: { stage: number; totalChunks: number }) {
  const stages = [
    `Searching ${totalChunks} passages`,
    "Ranking by relevance",
    "Composing a cited answer",
  ];

  return (
    <div className="mb-6">
      <div className="flex items-center gap-2">
        <span className="flex size-5 items-center justify-center border border-line font-display text-[9px] text-accent">
          JR
        </span>
        <span className="eyebrow">Working</span>
      </div>
      <ul className="mt-3 flex flex-col gap-1.5">
        {stages.map((label, index) => (
          <li
            key={label}
            className={`flex items-center gap-2 text-[11px] ${
              index <= stage ? "text-muted" : "text-faint/60"
            }`}
          >
            {index < stage ? (
              <Check className="size-3 text-accent" aria-hidden="true" />
            ) : index === stage ? (
              <Loader2 className="size-3 animate-spin text-accent" aria-hidden="true" />
            ) : (
              <span className="size-3" aria-hidden="true" />
            )}
            {label}
          </li>
        ))}
      </ul>
      <div className="mt-3 max-w-md space-y-2">
        <Skeleton className="h-3 w-11/12" />
        <Skeleton className="h-3 w-4/5" />
        <Skeleton className="h-3 w-2/3" />
      </div>
    </div>
  );
}

export function DocQaWorkspace({
  documents,
  stats,
  provider,
  model,
}: {
  documents: DocumentSummary[];
  stats: CorpusStats;
  provider: "live" | "mock";
  model: string;
}) {
  const router = useRouter();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [question, setQuestion] = useState("");
  const [scope, setScope] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [stage, setStage] = useState(0);
  const [highlight, setHighlight] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const scopedDocument = documents.find((document) => document.id === scope) ?? null;

  useEffect(() => {
    if (!loading) return;
    setStage(0);
    const timer = window.setInterval(() => {
      setStage((current) => Math.min(current + 1, 2));
    }, 550);
    return () => window.clearInterval(timer);
  }, [loading]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, loading]);

  async function ask(rawQuestion: string) {
    const trimmed = rawQuestion.trim();
    if (trimmed.length < 3 || loading) return;

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: trimmed,
      sources: [],
    };

    setMessages((current) => [...current, userMessage]);
    setQuestion("");
    setLoading(true);

    try {
      const response = await fetch("/api/demos/doc-qa/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: trimmed, documentId: scope }),
      });

      const payload = (await response.json()) as {
        answer?: string;
        sources?: RetrievedChunk[];
        provider?: string;
        model?: string;
        latencyMs?: number;
        fallbackReason?: string;
        error?: string;
      };

      if (!response.ok || !payload.answer) {
        throw new Error(payload.error ?? "The question could not be answered.");
      }

      setMessages((current) => [
        ...current,
        {
          id: `answer-${Date.now()}`,
          role: "assistant",
          content: payload.answer as string,
          sources: payload.sources ?? [],
          provider: payload.provider,
          model: payload.model,
          latencyMs: payload.latencyMs,
          fallbackReason: payload.fallbackReason ?? null,
        },
      ]);
    } catch (caught) {
      setMessages((current) => [
        ...current,
        {
          id: `error-${Date.now()}`,
          role: "assistant",
          content:
            caught instanceof Error
              ? caught.message
              : "The answer could not be retrieved. Try again.",
          sources: [],
          error: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function focusSource(messageId: string, citation: number) {
    const element = document.getElementById(`source-${messageId}-${citation}`);
    if (!element) return;

    const details = element.querySelector("details");
    if (details) details.open = true;

    element.scrollIntoView({ behavior: "smooth", block: "nearest" });
    setHighlight(element.id);
    window.setTimeout(() => setHighlight(null), 2600);
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void ask(question);
    }
  }

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[250px_minmax(0,1fr)]">
      <aside className="flex min-w-0 flex-col gap-4">
        <Panel
          title="Library"
          caption={`${stats.documentCount} documents · ${stats.chunkCount} passages`}
          action={<span className="chip">{stats.documentCount}</span>}
          bodyClassName="px-2 py-2"
        >
          <button
            type="button"
            aria-pressed={scope === null}
            onClick={() => setScope(null)}
            className={`mb-1 flex w-full items-center justify-between gap-2 border px-2.5 py-2 text-left transition-colors ${
              scope === null
                ? "border-accent/50 bg-[#17140e] text-ink"
                : "border-transparent text-muted hover:border-line hover:bg-raised/50 hover:text-ink"
            }`}
          >
            <span className="text-[11.5px]">All documents</span>
            <span className="font-mono text-[9.5px] text-faint">{stats.chunkCount}</span>
          </button>

          <ul className="flex flex-col">
            {documents.map((document) => {
              const active = scope === document.id;
              return (
                <li key={document.id}>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => setScope(active ? null : document.id)}
                    className={`flex w-full items-start gap-2 border px-2.5 py-2 text-left transition-colors ${
                      active
                        ? "border-accent/50 bg-[#17140e]"
                        : "border-transparent hover:border-line hover:bg-raised/50"
                    }`}
                  >
                    <span
                      className={`mt-[5px] size-1.5 shrink-0 rounded-full ${
                        active ? "bg-accent" : "bg-line-strong"
                      }`}
                      aria-hidden="true"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[11.5px] leading-snug text-ink">
                        {document.title}
                      </span>
                      <span className="mt-1 block text-[9px] uppercase tracking-[0.06em] text-faint">
                        {document.kind} · {document.chunkCount} passages ·{" "}
                        {formatDate(document.createdAt, "short")}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Panel>

        <AddDocument
          onAdded={() => {
            router.refresh();
          }}
        />

        <div className="border border-line p-4">
          <p className="eyebrow">Server-side only</p>
          <p className="mt-2 text-[10.5px] leading-relaxed text-faint">
            Questions go to a route handler that retrieves passages and composes the answer. The
            model key, if one is configured, never reaches this page.
          </p>
          <p className="mt-3 font-mono text-[9.5px] leading-relaxed text-faint">
            {stats.wordCount.toLocaleString("en-US")} words indexed
          </p>
        </div>
      </aside>

      <section className="panel flex h-[640px] max-h-[calc(100dvh-120px)] min-h-[520px] min-w-0 flex-col overflow-hidden">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
          <div className="flex min-w-0 items-center gap-2 text-[11px] text-muted">
            <span className="size-1.5 shrink-0 rounded-full bg-ok" aria-hidden="true" />
            <span className="shrink-0 text-faint">Scope</span>
            <span className="truncate text-ink">
              {scopedDocument ? scopedDocument.title : "All documents"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="chip">
              {provider === "live" ? `OpenAI · ${model}` : "Deterministic mock"}
            </span>
            {messages.length > 0 && (
              <button
                type="button"
                className="btn btn-ghost h-7 px-2 text-[10.5px]"
                onClick={() => setMessages([])}
              >
                Clear
              </button>
            )}
          </div>
        </header>

        <div
          ref={scrollRef}
          className="flex-1 overflow-y-auto px-4 py-5 sm:px-5"
          aria-live="polite"
          aria-busy={loading}
        >
          {messages.length === 0 && !loading ? (
            <div className="flex h-full flex-col justify-center gap-6">
              <div>
                <span className="flex size-9 items-center justify-center border border-line text-faint">
                  <FileSearch className="size-4" strokeWidth={1.5} aria-hidden="true" />
                </span>
                <h2 className="mt-4 font-display text-[26px] leading-tight tracking-tight">
                  Ask the library.
                </h2>
                <p className="mt-2 max-w-md text-[12.5px] leading-relaxed text-muted">
                  Answers are assembled from {stats.documentCount} seeded documents and cite the
                  passage they came from. If the corpus does not cover something, the answer says
                  so rather than guessing.
                </p>
              </div>

              <div>
                <p className="eyebrow">Try one of these</p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {SUGGESTIONS.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => void ask(suggestion)}
                      className="chip text-left transition-colors hover:border-line-strong hover:text-ink"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 border-t border-line pt-4 text-[10px] text-faint">
                <ShieldAlert className="size-3" aria-hidden="true" />
                {documents.length === 0
                  ? "The library is empty — add a document to get started."
                  : `${stats.chunkCount} passages ready · upload a PDF or paste text to extend the corpus.`}
              </div>
            </div>
          ) : (
            <>
              {messages.map((message) => {
                if (message.role === "user") {
                  return (
                    <div key={message.id} className="mb-6 flex justify-end">
                      <div className="max-w-[88%] border border-line bg-raised px-3.5 py-2.5 text-[12.5px] leading-relaxed text-ink">
                        {message.content}
                      </div>
                    </div>
                  );
                }

                return (
                  <article key={message.id} className="mb-8 last:mb-0">
                    <div className="flex items-center gap-2">
                      <span className="flex size-5 items-center justify-center border border-line font-display text-[9px] text-accent">
                        JR
                      </span>
                      <span className="eyebrow">
                        {message.error ? "Failed" : "Cited answer"}
                      </span>
                    </div>

                    <div
                      className={`mt-3 text-[13px] leading-relaxed ${
                        message.error ? "text-danger" : "text-muted"
                      }`}
                    >
                      {message.error ? (
                        <p className="border border-[#4a2c26] bg-[#1d1311] px-3 py-2.5">
                          {message.content}
                        </p>
                      ) : (
                        <AnswerBody
                          content={message.content}
                          onCite={(citation) => focusSource(message.id, citation)}
                        />
                      )}
                    </div>

                    {message.sources.length > 0 && (
                      <div className="mt-4 border-t border-line pt-3">
                        <p className="eyebrow">Sources · {message.sources.length}</p>
                        <ol className="mt-2 flex flex-col gap-1.5">
                          {message.sources.map((source, index) => {
                            const id = `source-${message.id}-${index + 1}`;
                            const active = highlight === id;

                            return (
                              <li
                                key={source.id}
                                id={id}
                                className={`border px-2.5 py-2 transition-colors ${
                                  active
                                    ? "border-accent/60 bg-[#17140e]"
                                    : "border-line bg-canvas/40"
                                }`}
                              >
                                <details>
                                  <summary className="flex cursor-pointer list-none items-start gap-2 [&::-webkit-details-marker]:hidden">
                                    <span className="font-mono text-[10px] text-accent">
                                      [{index + 1}]
                                    </span>
                                    <span className="min-w-0 flex-1 text-[11px] leading-snug text-ink">
                                      {source.documentTitle}
                                      <span className="mt-0.5 block text-[9.5px] text-faint">
                                        {source.heading} · score {source.score.toFixed(2)}
                                      </span>
                                    </span>
                                    <ChevronDown
                                      className="mt-0.5 size-3 shrink-0 text-faint"
                                      aria-hidden="true"
                                    />
                                  </summary>
                                  <p className="mt-2 border-l border-line pl-2.5 text-[10.5px] leading-relaxed text-muted">
                                    {source.content}
                                  </p>
                                </details>
                              </li>
                            );
                          })}
                        </ol>
                      </div>
                    )}

                    {!message.error && (
                      <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[9.5px] text-faint">
                        <span>{message.sources.length} passages retrieved</span>
                        <span aria-hidden="true">·</span>
                        <span>{message.latencyMs ?? 0} ms</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {message.provider === "openai" ? message.model : "deterministic mock"}
                        </span>
                      </p>
                    )}

                    {message.fallbackReason && (
                      <p className="mt-1.5 text-[9.5px] leading-relaxed text-accent">
                        {message.fallbackReason}
                      </p>
                    )}
                  </article>
                );
              })}
            </>
          )}

          {loading && <RetrievalProgress stage={stage} totalChunks={stats.chunkCount} />}
        </div>

        <form
          className="border-t border-line p-3 sm:p-4"
          onSubmit={(event) => {
            event.preventDefault();
            void ask(question);
          }}
        >
          <label htmlFor="question" className="sr-only">
            Ask a question about the documents
          </label>
          <div className="flex items-end gap-2">
            <textarea
              id="question"
              rows={2}
              className="input min-h-[52px] resize-y"
              placeholder="Ask about a clause, a process or an incident…"
              value={question}
              maxLength={600}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={handleKeyDown}
            />
            <button
              type="submit"
              className="btn btn-accent h-[52px] shrink-0"
              disabled={loading || question.trim().length < 3}
            >
              <Send className="size-3.5" aria-hidden="true" />
              Ask
            </button>
          </div>
          <div className="mt-2 flex items-center justify-between gap-3 text-[9.5px] text-faint">
            <span>Enter to send · Shift + Enter for a new line</span>
            <span>{question.length}/600</span>
          </div>
        </form>
      </section>
    </div>
  );
}
