import { NextResponse } from "next/server";
import {
  createApiOrder,
  getApiOrderStats,
  listOrders,
  logApiRequest,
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

export async function GET(request: Request) {
  const started = Date.now();
  const url = new URL(request.url);
  const path = `${url.pathname}${url.search}`;
  const status = url.searchParams.get("status") ?? undefined;
  const limitParam = url.searchParams.get("limit");

  if (status && !STATUSES.includes(status as ApiOrderStatus)) {
    const payload = {
      error: {
        message: "Unknown status filter.",
        allowed: STATUSES,
      },
    };
    log("GET", path, 400, started, "", JSON.stringify(payload));
    return NextResponse.json(payload, { status: 400 });
  }

  let limit = 20;
  if (limitParam !== null) {
    if (!/^\d+$/.test(limitParam)) {
      const payload = { error: { message: "limit must be a whole number between 1 and 50." } };
      log("GET", path, 400, started, "", JSON.stringify(payload));
      return NextResponse.json(payload, { status: 400 });
    }
    limit = Number(limitParam);
    if (limit < 1 || limit > 50) {
      const payload = { error: { message: "limit must be between 1 and 50." } };
      log("GET", path, 400, started, "", JSON.stringify(payload));
      return NextResponse.json(payload, { status: 400 });
    }
  }

  const orders = listOrders({ status, limit });
  const payload = {
    data: orders,
    meta: {
      count: orders.length,
      totalOrders: getApiOrderStats().orders,
      filteredBy: status ?? null,
    },
  };
  log("GET", path, 200, started, "", JSON.stringify(payload));
  return NextResponse.json(payload);
}

export async function POST(request: Request) {
  const started = Date.now();
  const path = new URL(request.url).pathname;
  const raw = await request.text();

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    const payload = { error: { message: "Request body must be valid JSON." } };
    log("POST", path, 400, started, raw, JSON.stringify(payload));
    return NextResponse.json(payload, { status: 400 });
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    const payload = { error: { message: "Request body must be a JSON object." } };
    log("POST", path, 400, started, raw, JSON.stringify(payload));
    return NextResponse.json(payload, { status: 400 });
  }

  const input = parsed as {
    customer?: unknown;
    email?: unknown;
    status?: unknown;
    items?: unknown;
  };

  const result = createApiOrder({
    customer: String(input.customer ?? ""),
    email: String(input.email ?? ""),
    status: input.status as ApiOrderStatus | undefined,
    items: Array.isArray(input.items)
      ? (input.items as Array<{ sku: string; description: string; quantity: number; unitCents: number }>)
      : [],
  });

  if (!result.ok) {
    const payload = {
      error: { message: "Validation failed.", fields: result.errors },
    };
    log("POST", path, 422, started, raw, JSON.stringify(payload));
    return NextResponse.json(payload, { status: 422 });
  }

  const payload = { data: result.order };
  log("POST", path, 201, started, raw, JSON.stringify(payload));
  return NextResponse.json(payload, { status: 201 });
}
