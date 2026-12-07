import { NextResponse } from "next/server";
import {
  getApiOrder,
  logApiRequest,
  updateApiOrder,
} from "@/db/queries/api-orders";
import type { ApiOrderStatus } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STATUSES: ApiOrderStatus[] = ["pending", "paid", "shipped", "cancelled"];

function log(method: string, path: string, status: number, started: number, requestBody: string, responseBody: string) {
  logApiRequest({
    method,
    path,
    status,
    durationMs: Date.now() - started,
    requestBody,
    responseBody,
  });
}

function parseId(value: string): number | null {
  if (!/^\d+$/.test(value)) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const started = Date.now();
  const { id: rawId } = await params;
  const path = `/api/v1/orders/${rawId}`;
  const id = parseId(rawId);

  if (!id) {
    const payload = { error: { message: "Order id must be a positive integer." } };
    log("GET", path, 400, started, "", JSON.stringify(payload));
    return NextResponse.json(payload, { status: 400 });
  }

  const order = getApiOrder(id);
  if (!order) {
    const payload = { error: { message: `Order ${id} was not found.` } };
    log("GET", path, 404, started, "", JSON.stringify(payload));
    return NextResponse.json(payload, { status: 404 });
  }

  const payload = { data: order };
  log("GET", path, 200, started, "", JSON.stringify(payload));
  return NextResponse.json(payload);
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const started = Date.now();
  const { id: rawId } = await params;
  const path = `/api/v1/orders/${rawId}`;
  const id = parseId(rawId);
  const raw = await request.text();

  if (!id) {
    const payload = { error: { message: "Order id must be a positive integer." } };
    log("PATCH", path, 400, started, raw, JSON.stringify(payload));
    return NextResponse.json(payload, { status: 400 });
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    const payload = { error: { message: "Request body must be valid JSON." } };
    log("PATCH", path, 400, started, raw, JSON.stringify(payload));
    return NextResponse.json(payload, { status: 400 });
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    const payload = { error: { message: "Request body must be a JSON object." } };
    log("PATCH", path, 400, started, raw, JSON.stringify(payload));
    return NextResponse.json(payload, { status: 400 });
  }

  const input = parsed as { status?: unknown; customer?: unknown; email?: unknown };

  if (input.status !== undefined && !STATUSES.includes(input.status as ApiOrderStatus)) {
    const payload = {
      error: {
        message: "Validation failed.",
        fields: { status: `Status must be one of: ${STATUSES.join(", ")}.` },
      },
    };
    log("PATCH", path, 422, started, raw, JSON.stringify(payload));
    return NextResponse.json(payload, { status: 422 });
  }

  if (!getApiOrder(id)) {
    const payload = { error: { message: `Order ${id} was not found.` } };
    log("PATCH", path, 404, started, raw, JSON.stringify(payload));
    return NextResponse.json(payload, { status: 404 });
  }

  const result = updateApiOrder(id, {
    status: input.status as ApiOrderStatus | undefined,
    customer: input.customer === undefined ? undefined : String(input.customer),
    email: input.email === undefined ? undefined : String(input.email),
  });

  if (!result.ok) {
    const payload = { error: { message: "Validation failed.", fields: result.errors } };
    log("PATCH", path, 422, started, raw, JSON.stringify(payload));
    return NextResponse.json(payload, { status: 422 });
  }

  const payload = { data: result.order };
  log("PATCH", path, 200, started, raw, JSON.stringify(payload));
  return NextResponse.json(payload);
}
