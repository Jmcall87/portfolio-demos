"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Clock3, Loader2, Play, Terminal } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { classNames, formatDateTime } from "@/lib/format";
import type { ApiOrder, ApiRequestLog } from "@/lib/types";

interface Endpoint {
  key: string;
  method: "GET" | "POST" | "PATCH";
  path: string;
  label: string;
  description: string;
  body?: string;
}

const ENDPOINTS: Endpoint[] = [
  {
    key: "list",
    method: "GET",
    path: "/api/v1/orders?limit=5",
    label: "List orders",
    description: "Returns the newest orders. Supports status and limit query parameters.",
  },
  {
    key: "get",
    method: "GET",
    path: "/api/v1/orders/1",
    label: "Fetch one order",
    description: "Returns a single order with its line items, or a 404 with a message.",
  },
  {
    key: "create",
    method: "POST",
    path: "/api/v1/orders",
    label: "Create order",
    description: "Validates the customer, email and line items, then assigns the next reference.",
    body: JSON.stringify(
      {
        customer: "Avery Quinn",
        email: "avery@northloop.example",
        status: "pending",
        items: [
          { sku: "LAMP-01", description: "Brass desk lamp", quantity: 1, unitCents: 18900 },
          { sku: "BULB-04", description: "Warm LED bulb, E27", quantity: 2, unitCents: 3000 },
        ],
      },
      null,
      2,
    ),
  },
  {
    key: "patch",
    method: "PATCH",
    path: "/api/v1/orders/1",
    label: "Update status",
    description: "Updates status, customer or email. Unknown fields are ignored; bad values return 422.",
    body: JSON.stringify({ status: "shipped" }, null, 2),
  },
];

interface ResultState {
  method: string;
  path: string;
  status: number;
  durationMs: number;
  body: string;
}

function pretty(value: string): string {
  try {
    return JSON.stringify(JSON.parse(value), null, 2);
  } catch {
    return value;
  }
}

function statusTone(status: number): string {
  if (status >= 500) return "border-[#4a2c26] text-danger";
  if (status >= 400) return "border-[#4a3a20] text-accent";
  return "border-[#2d4635] text-ok";
}

export function ApiConsole({ orders, logs }: { orders: ApiOrder[]; logs: ApiRequestLog[] }) {
  const router = useRouter();
  const [selected, setSelected] = useState(ENDPOINTS[0]);
  const [body, setBody] = useState(ENDPOINTS[0].body ?? "");
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<ResultState | null>(null);
  const [error, setError] = useState<string | null>(null);

  function choose(endpoint: Endpoint) {
    setSelected(endpoint);
    setBody(endpoint.body ?? "");
    setResult(null);
    setError(null);
  }

  async function send() {
    setSending(true);
    setError(null);
    setResult(null);

    const started = performance.now();

    try {
      if (selected.body !== undefined) {
        try {
          JSON.parse(body);
        } catch {
          throw new Error("The request body is not valid JSON.");
        }
      }

      const response = await fetch(selected.path, {
        method: selected.method,
        headers: selected.body !== undefined ? { "content-type": "application/json" } : {},
        body: selected.body !== undefined ? body : undefined,
      });
      const text = await response.text();
      const durationMs = Math.round(performance.now() - started);

      setResult({
        method: selected.method,
        path: selected.path,
        status: response.status,
        durationMs,
        body: text,
      });
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The request could not be sent.");
    } finally {
      setSending(false);
    }
  }

  function loadLog(log: ApiRequestLog) {
    setResult({
      method: log.method,
      path: log.path,
      status: log.status,
      durationMs: log.durationMs,
      body: log.responseBody,
    });
    setError(null);
  }

  return (
    <div className="mt-6 flex flex-col gap-6">
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
        <section className="panel">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <p className="eyebrow">Request</p>
              <h2 className="mt-1 font-display text-[18px] tracking-tight">
                {selected.method} <span className="font-mono text-[12px] text-muted">{selected.path}</span>
              </h2>
            </div>
            <span className="chip">{orders.length} seeded orders</span>
          </header>

          <div className="px-5 py-5">
            <label htmlFor="endpoint" className="label">
              Endpoint
            </label>
            <select
              id="endpoint"
              className="input"
              value={selected.key}
              onChange={(event) => {
                const endpoint = ENDPOINTS.find((candidate) => candidate.key === event.target.value);
                if (endpoint) choose(endpoint);
              }}
            >
              {ENDPOINTS.map((endpoint) => (
                <option key={endpoint.key} value={endpoint.key}>
                  {endpoint.method} {endpoint.path} — {endpoint.label}
                </option>
              ))}
            </select>
            <p className="mt-2 text-[10.5px] leading-relaxed text-faint">{selected.description}</p>

            <div className="mt-5">
              <div className="mb-1 flex items-center justify-between gap-2">
                <label htmlFor="request-body" className="label mb-0">
                  JSON body
                </label>
                <span className="text-[9.5px] text-faint">
                  {selected.body === undefined ? "Not sent for GET" : `${body.length}/8,000`}
                </span>
              </div>
              <textarea
                id="request-body"
                className="input min-h-[190px] resize-y font-mono text-[11px] leading-relaxed"
                value={body}
                onChange={(event) => setBody(event.target.value)}
                disabled={selected.body === undefined}
                placeholder={selected.body === undefined ? "GET requests have no body." : "{}"}
                maxLength={8000}
              />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button type="button" className="btn btn-accent" onClick={send} disabled={sending}>
                {sending ? (
                  <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Play className="size-3.5" aria-hidden="true" />
                )}
                {sending ? "Sending…" : "Send request"}
              </button>
              <span className="text-[10px] text-faint">
                Logged to SQLite with status and response.
              </span>
            </div>

            {error && (
              <p role="alert" className="mt-3 border border-[#4a2c26] bg-[#1d1311] px-3 py-2 text-[11px] text-danger">
                {error}
              </p>
            )}

            <div className="mt-5 border-t border-line pt-4">
              <p className="eyebrow flex items-center gap-1.5">
                <Terminal className="size-3" aria-hidden="true" />
                Equivalent curl
              </p>
              <pre className="mt-2 overflow-x-auto border border-line bg-canvas/60 px-3 py-2.5 font-mono text-[10px] leading-relaxed text-muted">
{`curl -X ${selected.method} http://localhost:3000${selected.path} \\
  -H 'content-type: application/json'${selected.body === undefined ? "" : ` \\
  -d '${body.replace(/\s+/g, " ").slice(0, 220)}'`}`}
              </pre>
            </div>
          </div>
        </section>

        <section className="panel flex flex-col">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <p className="eyebrow">Response</p>
              <h2 className="mt-1 font-display text-[18px] tracking-tight">
                {result ? `${result.status} · ${result.durationMs}ms` : "Nothing sent yet"}
              </h2>
            </div>
            {result && (
              <span
                className={classNames(
                  "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px]",
                  statusTone(result.status),
                )}
              >
                {result.status < 400 ? (
                  <Check className="size-3" aria-hidden="true" />
                ) : (
                  <Clock3 className="size-3" aria-hidden="true" />
                )}
                {result.status < 400 ? "Success" : "Check the body"}
              </span>
            )}
          </header>

          <div className="flex-1 px-5 py-5">
            {!result ? (
              <EmptyState
                icon={Terminal}
                title="Send a request to see the response"
                description="The console shows the raw status code, round-trip timing and the JSON body the API returned."
              />
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2 text-[10px] text-faint">
                  <span className="font-mono text-ink">{result.method}</span>
                  <span className="font-mono">{result.path}</span>
                  <span>·</span>
                  <span>{result.durationMs}ms</span>
                </div>
                <pre className="mt-3 max-h-[520px] overflow-auto border border-line bg-canvas/60 px-3 py-3 font-mono text-[10.5px] leading-relaxed text-muted">
{pretty(result.body)}
                </pre>
              </>
            )}
          </div>
        </section>
      </div>

      <section className="panel">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="font-display text-[18px] tracking-tight">Request history</h2>
            <p className="mt-1 text-[11px] text-faint">
              Every API call writes a row. Click one to inspect the stored response.
            </p>
          </div>
          <span className="chip">{logs.length} recent</span>
        </header>

        {logs.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={Terminal}
              title="No requests logged"
              description="Send a request above and it will appear here with its method, path, status and timing."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] border-collapse text-left text-[11px]">
              <thead>
                <tr className="border-b border-line text-faint">
                  <th scope="col" className="eyebrow px-4 py-2.5 font-semibold">Method</th>
                  <th scope="col" className="eyebrow px-3 py-2.5 font-semibold">Path</th>
                  <th scope="col" className="eyebrow px-3 py-2.5 text-right font-semibold">Status</th>
                  <th scope="col" className="eyebrow px-3 py-2.5 text-right font-semibold">Time</th>
                  <th scope="col" className="eyebrow px-3 py-2.5 text-right font-semibold">When</th>
                  <th scope="col" className="relative px-4 py-2.5 text-right font-semibold">
                    <span className="sr-only">Inspect</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id} className="border-b border-line/60 last:border-0 hover:bg-raised/40">
                    <td className="px-4 py-2.5 font-mono text-[10px] text-ink">{log.method}</td>
                    <td className="max-w-[260px] truncate px-3 py-2.5 font-mono text-[10px] text-muted">
                      {log.path}
                    </td>
                    <td className={classNames("px-3 py-2.5 text-right font-mono", log.status >= 400 ? "text-accent" : "text-ok")}>
                      {log.status}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-faint">{log.durationMs}ms</td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right text-[9.5px] text-faint">
                      {formatDateTime(log.createdAt)}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        className="text-[10px] text-muted transition-colors hover:text-accent"
                        onClick={() => loadLog(log)}
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
