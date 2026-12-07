import type Database from "better-sqlite3";
import { buildDigest } from "@/lib/meeting-digest";
import { signPayload, verifySignature } from "@/lib/webhook";
import { matchRecords, type MatchRecord } from "@/lib/sync-match";
import { MEETING_SEEDS } from "./meetings-seed";

const DAY = 86_400_000;

function isoDaysAgo(days: number): string {
  return new Date(Date.now() - days * DAY).toISOString();
}

function dateDaysAgo(days: number): string {
  return isoDaysAgo(days).slice(0, 10);
}

interface InvoiceSeedLine {
  description: string;
  quantity: number;
  unitCents: number;
}

interface ExtractionSeed {
  supplier: string;
  number: string;
  issuedDaysAgo: number;
  dueDaysAgo: number;
  taxRate: number;
  confidence: number;
  lines: InvoiceSeedLine[];
}

export function seedPhaseTwo(db: Database.Database): void {
  seedExtractions(db);
  seedSync(db);
  seedReorder(db);
  seedApi(db);
  seedWebhooks(db);
  seedMeetings(db);
}

function seedExtractions(db: Database.Database) {
  const insert = db.prepare(
    `INSERT INTO invoice_extractions (supplier, invoice_number, invoice_date, due_date, currency,
       subtotal_cents, tax_cents, total_cents, confidence_json, source, created_at)
     VALUES (?, ?, ?, ?, 'USD', ?, ?, ?, ?, 'seed', ?)`,
  );
  const insertLine = db.prepare(
    `INSERT INTO invoice_extraction_lines (extraction_id, description, quantity, unit_cents, position)
     VALUES (?, ?, ?, ?, ?)`,
  );

  const seeds: ExtractionSeed[] = [
    {
      supplier: "Ridgeline Fasteners",
      number: "RF-8842",
      issuedDaysAgo: 13,
      dueDaysAgo: -17,
      taxRate: 0,
      confidence: 0.94,
      lines: [
        { description: "Stainless hex bolts M8x50", quantity: 120, unitCents: 185 },
        { description: "Zinc washers M8", quantity: 300, unitCents: 14 },
        { description: "Threadlocker 50ml", quantity: 12, unitCents: 975 },
        { description: "Anchor bolts 1/2 x 6", quantity: 40, unitCents: 840 },
      ],
    },
    {
      supplier: "Cascade Paper & Packaging",
      number: "CP-2291",
      issuedDaysAgo: 25,
      dueDaysAgo: -5,
      taxRate: 0,
      confidence: 0.91,
      lines: [
        { description: "Kraft mailer 12x16", quantity: 500, unitCents: 42 },
        { description: "Packing tape 48mm", quantity: 72, unitCents: 310 },
        { description: "Bubble wrap 500mm", quantity: 4, unitCents: 2450 },
      ],
    },
    {
      supplier: "Willamette Industrial Supply",
      number: "WIS-77120",
      issuedDaysAgo: 40,
      dueDaysAgo: -10,
      taxRate: 0,
      confidence: 0.88,
      lines: [
        { description: "Safety glasses, clear", quantity: 24, unitCents: 625 },
        { description: "Nitrile gloves, medium", quantity: 20, unitCents: 1295 },
        { description: "Ear plugs, 200 pairs", quantity: 5, unitCents: 1850 },
      ],
    },
    {
      supplier: "Olympia Industrial Coatings",
      number: "OIC-5518",
      issuedDaysAgo: 59,
      dueDaysAgo: -29,
      taxRate: 8.9,
      confidence: 0.76,
      lines: [
        { description: "Epoxy primer, 5 gallon", quantity: 6, unitCents: 18_900 },
        { description: "Urethane topcoat, 5 gallon", quantity: 4, unitCents: 22_400 },
      ],
    },
    {
      supplier: "Ridgeline Fasteners",
      number: "RF-8790",
      issuedDaysAgo: 80,
      dueDaysAgo: -50,
      taxRate: 0,
      confidence: 0.86,
      lines: [
        { description: "Hex nuts M8, box of 500", quantity: 1, unitCents: 4500 },
        { description: "Spring washers M8", quantity: 400, unitCents: 12 },
        { description: "Threaded rod 1m", quantity: 60, unitCents: 725 },
      ],
    },
    {
      supplier: "Cascade Paper & Packaging",
      number: "CP-2244",
      issuedDaysAgo: 96,
      dueDaysAgo: -66,
      taxRate: 0,
      confidence: 0.83,
      lines: [
        { description: "Corrugated sheets 600x400", quantity: 200, unitCents: 135 },
        { description: "Edge protectors", quantity: 150, unitCents: 48 },
      ],
    },
  ];

  seeds.forEach((seed) => {
    const subtotal = seed.lines.reduce(
      (sum, line) => sum + Math.round(line.quantity * line.unitCents),
      0,
    );
    const tax = Math.round((subtotal * seed.taxRate) / 100);
    const total = subtotal + tax;

    const confidence = {
      supplier: seed.confidence,
      invoiceNumber: Math.min(seed.confidence + 0.02, 0.98),
      invoiceDate: seed.confidence,
      dueDate: seed.confidence - 0.03,
      subtotal: 0.95,
      tax: seed.taxRate > 0 ? seed.confidence : 0.9,
      total: 0.97,
      lines: seed.confidence - 0.02,
    };

    const result = insert.run(
      seed.supplier,
      seed.number,
      dateDaysAgo(seed.issuedDaysAgo),
      dateDaysAgo(seed.dueDaysAgo),
      subtotal,
      tax,
      total,
      JSON.stringify(confidence),
      isoDaysAgo(seed.issuedDaysAgo),
    );

    seed.lines.forEach((line, position) => {
      insertLine.run(
        Number(result.lastInsertRowid),
        line.description,
        line.quantity,
        line.unitCents,
        position,
      );
    });
  });
}

function seedSync(db: Database.Database) {
  const shop: MatchRecord[] = [
    { sku: "SKU-100", name: "6in swivel casters", priceCents: 1899, qty: 48 },
    { sku: "SKU-101", name: "Folding hand truck", priceCents: 7499, qty: 22 },
    { sku: "SKU-102", name: "Ratchet strap 2in", priceCents: 1450, qty: 130 },
    { sku: "SKU-103", name: "Pallet jack 2.5t", priceCents: 32_900, qty: 6 },
    { sku: "SKU-104", name: "Bubble wrap 500mm", priceCents: 2450, qty: 64 },
    { sku: "SKU-105", name: "Packing tape 48mm", priceCents: 310, qty: 420 },
    { sku: "SKU-106", name: "Kraft mailer 12x16", priceCents: 42, qty: 1800 },
    { sku: "SKU-107", name: "Safety gloves, large", priceCents: 1295, qty: 90 },
    { sku: "SKU-108", name: "Nitrile gloves, medium", priceCents: 1295, qty: 76 },
    { sku: "SKU-109", name: "Label printer ribbons", priceCents: 1890, qty: 40 },
    { sku: "SKU-110", name: "Corrugated sheets 600x400", priceCents: 135, qty: 300 },
    { sku: "SKU-111", name: "Stretch film 500mm", priceCents: 1650, qty: 55 },
  ];

  const accounting: MatchRecord[] = [
    { sku: "SKU-100", name: "6in swivel casters", priceCents: 1799, qty: 48 },
    { sku: "SKU-101", name: "Folding hand truck", priceCents: 7499, qty: 22 },
    { sku: "SKU-102", name: "Ratchet strap 2in", priceCents: 1450, qty: 130 },
    { sku: "SKU-103", name: "Pallet jack 2.5t", priceCents: 32_900, qty: 4 },
    { sku: "SKU-105", name: "Packing tape 48mm", priceCents: 310, qty: 420 },
    { sku: "SKU-106", name: "Kraft mailer 12x16", priceCents: 42, qty: 1800 },
    { sku: "SKU-107", name: "Safety gloves, large", priceCents: 1295, qty: 90 },
    { sku: "SKU-108", name: "Nitrile gloves, medium", priceCents: 1295, qty: 70 },
    { sku: "SKU-109", name: "Label printer ribbons", priceCents: 1890, qty: 40 },
    { sku: "SKU-110", name: "Corrugated sheets 600x400", priceCents: 135, qty: 300 },
    { sku: "SKU-111", name: "Stretch film 500mm", priceCents: 1550, qty: 55 },
    { sku: "SKU-112", name: "Recycled void fill", priceCents: 2200, qty: 35 },
    { sku: "SKU-105", name: "Packing tape 48mm (old import)", priceCents: 310, qty: 420 },
  ];

  const insertShop = db.prepare(
    `INSERT INTO sync_shop_records (sku, name, price_cents, qty, updated_at) VALUES (?, ?, ?, ?, ?)`,
  );
  const insertAccounting = db.prepare(
    `INSERT INTO sync_accounting_records (sku, name, price_cents, qty, updated_at) VALUES (?, ?, ?, ?, ?)`,
  );

  shop.forEach((record) => insertShop.run(record.sku, record.name, record.priceCents, record.qty, isoDaysAgo(1)));
  accounting.forEach((record) =>
    insertAccounting.run(record.sku, record.name, record.priceCents, record.qty, isoDaysAgo(2)),
  );

  const pairs = matchRecords(shop, accounting);
  const resolutions: Array<"shop" | "accounting" | "ignored" | null> = pairs.map((pair) => {
    if (pair.status === "matched") return null;
    if (pair.status === "duplicate" || pair.status === "missing_accounting") return "ignored";
    return "accounting";
  });

  const insertRun = db.prepare(
    `INSERT INTO sync_runs (started_at, duration_ms, total, matched, mismatched) VALUES (?, ?, ?, ?, ?)`,
  );
  const insertPair = db.prepare(
    `INSERT INTO sync_pairs (run_id, sku, name, shop_price_cents, accounting_price_cents, shop_qty,
       accounting_qty, status, detail, resolution, resolved_at, note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const insertDecision = db.prepare(
    `INSERT INTO sync_decisions (run_id, pair_id, sku, action, note, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );

  const runSeeds = [
    { daysAgo: 12, duration: 412, resolveThrough: 6 },
    { daysAgo: 3, duration: 287, resolveThrough: 2 },
    { daysAgo: 0.2, duration: 341, resolveThrough: 0 },
  ];

  runSeeds.forEach((seed) => {
    const matched = pairs.filter((pair) => pair.status === "matched").length;
    const runResult = insertRun.run(
      isoDaysAgo(seed.daysAgo),
      seed.duration,
      pairs.length,
      matched,
      pairs.length - matched,
    );
    const runId = Number(runResult.lastInsertRowid);
    let resolved = 0;

    pairs.forEach((pair, index) => {
      const resolution = index < seed.resolveThrough ? resolutions[index] : null;
      const resolvedAt = resolution ? isoDaysAgo(seed.daysAgo) : null;
      const pairResult = insertPair.run(
        runId,
        pair.sku,
        pair.name,
        pair.shopPriceCents,
        pair.accountingPriceCents,
        pair.shopQty,
        pair.accountingQty,
        pair.status,
        pair.detail,
        resolution,
        resolvedAt,
        null,
      );

      if (resolution) {
        resolved += 1;
        const action =
          resolution === "ignored"
            ? "Ignored the difference"
            : resolution === "shop"
              ? "Accepted storefront value"
              : "Accepted accounting value";
        insertDecision.run(
          runId,
          Number(pairResult.lastInsertRowid),
          pair.sku,
          action,
          null,
          resolvedAt,
        );
      }
    });

    void resolved;
  });
}

function seedReorder(db: Database.Database) {
  const insertItem = db.prepare(
    `INSERT INTO stock_items (sku, name, category, supplier, supplier_email, unit, on_hand,
       reorder_point, reorder_qty, unit_cost_cents, lead_days, usage_30d)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );

  const items = [
    ["RF-HEX-M8", "Hex bolts M8 x 50", "Fasteners", "Ridgeline Fasteners", "accounts@ridgelinefasteners.example", "box of 100", 4, 8, 20, 1850, 4, 26],
    ["RF-WASH-M8", "Zinc washers M8", "Fasteners", "Ridgeline Fasteners", "accounts@ridgelinefasteners.example", "box of 500", 2, 6, 15, 1400, 4, 30],
    ["CP-MAILER", "Kraft mailer 12x16", "Packaging", "Cascade Paper & Packaging", "orders@cascadepaper.example", "bundle of 50", 120, 250, 500, 4200, 7, 900],
    ["CP-TAPE", "Packing tape 48mm", "Packaging", "Cascade Paper & Packaging", "orders@cascadepaper.example", "case of 36", 340, 120, 144, 310, 7, 96],
    ["WIS-GLOVE-M", "Nitrile gloves, medium", "Safety", "Willamette Industrial Supply", "sales@willametteindustrial.example", "box of 100", 8, 12, 24, 1295, 5, 18],
    ["WIS-GLASS", "Safety glasses, clear", "Safety", "Willamette Industrial Supply", "sales@willametteindustrial.example", "pair", 30, 10, 24, 625, 5, 6],
    ["OIC-PRIMER", "Epoxy primer, 5 gallon", "Coatings", "Olympia Industrial Coatings", "orders@olympiacoatings.example", "pail", 3, 4, 6, 18_900, 10, 4],
    ["OIC-TOPCOAT", "Urethane topcoat, 5 gallon", "Coatings", "Olympia Industrial Coatings", "orders@olympiacoatings.example", "pail", 6, 3, 4, 22_400, 10, 2],
    ["PM-SHEET", "Corrugated sheets 600x400", "Packaging", "Portland Sheet Metal", "quotes@portlandsheetmetal.example", "bundle of 50", 60, 100, 200, 13_500, 9, 120],
    ["PM-EDGE", "Edge protectors", "Packaging", "Portland Sheet Metal", "quotes@portlandsheetmetal.example", "pack of 50", 240, 50, 150, 4800, 9, 40],
  ] as const;

  const ids = new Map<string, number>();
  items.forEach((item) => {
    const result = insertItem.run(...item);
    ids.set(item[0], Number(result.lastInsertRowid));
  });

  const insertPo = db.prepare(
    `INSERT INTO purchase_orders (number, supplier, status, created_at, sent_at, total_cents, notes)
     VALUES (?, ?, 'sent', ?, ?, ?, ?)`,
  );
  const insertPoLine = db.prepare(
    `INSERT INTO purchase_order_lines (po_id, item_id, sku, name, quantity, unit_cost_cents)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  const insertOutbox = db.prepare(
    `INSERT INTO po_outbox (po_id, to_email, subject, body, sent_at) VALUES (?, ?, ?, ?, ?)`,
  );

  const poSeeds = [
    {
      number: "PO-2026-041",
      supplier: "Ridgeline Fasteners",
      email: "accounts@ridgelinefasteners.example",
      daysAgo: 4,
      notes: "Restock before the December install window.",
      lines: [
        { item: "RF-HEX-M8", quantity: 20 },
        { item: "RF-WASH-M8", quantity: 15 },
      ],
    },
    {
      number: "PO-2026-040",
      supplier: "Cascade Paper & Packaging",
      email: "orders@cascadepaper.example",
      daysAgo: 11,
      notes: "Monthly packaging replenishment.",
      lines: [{ item: "CP-MAILER", quantity: 500 }],
    },
  ];

  poSeeds.forEach((po) => {
    const lineData = po.lines.map((line) => {
      const source = items.find((item) => item[0] === line.item)!;
      return {
        itemId: ids.get(line.item)!,
        sku: source[0],
        name: source[1],
        quantity: line.quantity,
        unitCostCents: source[9],
      };
    });
    const total = lineData.reduce((sum, line) => sum + line.quantity * line.unitCostCents, 0);
    const sentAt = isoDaysAgo(po.daysAgo);
    const result = insertPo.run(po.number, po.supplier, sentAt, sentAt, total, po.notes);
    const poId = Number(result.lastInsertRowid);

    lineData.forEach((line) =>
      insertPoLine.run(poId, line.itemId, line.sku, line.name, line.quantity, line.unitCostCents),
    );

    insertOutbox.run(
      poId,
      po.email,
      `Purchase order ${po.number}`,
      `Hi ${po.supplier},\n\nPlease supply the items on ${po.number}. Delivery to Northline Electric, 2140 SE Division St, Portland OR. Total ${(total / 100).toFixed(2)} USD.\n\nThanks,\nJoshua Mcallister`,
      sentAt,
    );
  });
}

function seedApi(db: Database.Database) {
  const insertOrder = db.prepare(
    `INSERT INTO api_orders (reference, customer, email, status, total_cents, currency, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'USD', ?, ?)`,
  );
  const insertItem = db.prepare(
    `INSERT INTO api_order_items (order_id, sku, description, quantity, unit_cents, position)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  const insertLog = db.prepare(
    `INSERT INTO api_request_log (method, path, status, duration_ms, request_body, response_body, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );

  const orders = [
    {
      reference: "ORD-1042",
      customer: "Maya Chen",
      email: "maya@fieldnote.example",
      status: "paid",
      createdDaysAgo: 2,
      items: [
        { sku: "LAMP-01", description: "Brass desk lamp", quantity: 1, unitCents: 18_900 },
        { sku: "BULB-04", description: "Warm LED bulb, E27", quantity: 2, unitCents: 3000 },
      ],
    },
    {
      reference: "ORD-1043",
      customer: "Marcus Bell",
      email: "marcus.bell@halcyonfreight.example",
      status: "shipped",
      createdDaysAgo: 4,
      items: [
        { sku: "SHELF-24", description: "Steel shelving, 24-bay", quantity: 1, unitCents: 21_000 },
        { sku: "SURVEY-01", description: "Site survey and layout plan", quantity: 1, unitCents: 18_000 },
      ],
    },
    {
      reference: "ORD-1044",
      customer: "Elena Marsh",
      email: "elena@brightwellgoods.example",
      status: "pending",
      createdDaysAgo: 1,
      items: [
        { sku: "PALLET-EU", description: "Euro pallet, heat treated", quantity: 12, unitCents: 2400 },
        { sku: "STRETCH-500", description: "Stretch film 500mm", quantity: 6, unitCents: 1650 },
      ],
    },
    {
      reference: "ORD-1045",
      customer: "Tomás Ferreira",
      email: "tomas@northwindsupply.example",
      status: "cancelled",
      createdDaysAgo: 7,
      items: [
        { sku: "LABEL-4X6", description: "Thermal labels, 4x6", quantity: 4, unitCents: 2225 },
      ],
    },
  ];

  for (const order of orders) {
    const total = order.items.reduce((sum, item) => sum + item.quantity * item.unitCents, 0);
    const createdAt = isoDaysAgo(order.createdDaysAgo);
    const result = insertOrder.run(
      order.reference,
      order.customer,
      order.email,
      order.status,
      total,
      createdAt,
      createdAt,
    );
    const orderId = Number(result.lastInsertRowid);
    order.items.forEach((item, position) =>
      insertItem.run(orderId, item.sku, item.description, item.quantity, item.unitCents, position),
    );
  }

  insertLog.run(
    "GET",
    "/api/v1/orders?limit=2",
    200,
    8,
    "",
    JSON.stringify({ data: [], meta: { count: 2, total: 4 } }),
    isoDaysAgo(1.4),
  );
  insertLog.run(
    "POST",
    "/api/v1/orders",
    201,
    17,
    JSON.stringify({ customer: "Elena Marsh", email: "elena@brightwellgoods.example" }),
    JSON.stringify({ data: { reference: "ORD-1044" } }),
    isoDaysAgo(1.2),
  );
  insertLog.run(
    "PATCH",
    "/api/v1/orders/2",
    200,
    12,
    JSON.stringify({ status: "shipped" }),
    JSON.stringify({ data: { reference: "ORD-1043", status: "shipped" } }),
    isoDaysAgo(0.8),
  );
}

function seedWebhooks(db: Database.Database) {
  const insert = db.prepare(
    `INSERT INTO webhook_events (event_id, method, path, headers_json, body, content_type, size_bytes,
       signature, signature_valid, received_at, source, replay_count)
     VALUES (?, 'POST', ?, ?, ?, 'application/json', ?, ?, ?, ?, 'seed', ?)`,
  );

  const events = [
    {
      eventId: "evt_pay_9f2c",
      body: JSON.stringify({
        id: "evt_pay_9f2c",
        type: "payment_intent.succeeded",
        created: 1796458200,
        data: { object: { id: "pi_3Oq7", amount: 24900, currency: "usd", customer: "maya@fieldnote.example" } },
      }),
      daysAgo: 0.3,
      replayCount: 0,
      invalid: false,
    },
    {
      eventId: "evt_order_7b1d",
      body: JSON.stringify({
        id: "evt_order_7b1d",
        type: "order.created",
        data: { object: { reference: "ORD-1044", customer: "Elena Marsh", total: 14850 } },
      }),
      daysAgo: 0.9,
      replayCount: 0,
      invalid: false,
    },
    {
      eventId: "evt_invoice_4a88",
      body: JSON.stringify({
        id: "evt_invoice_4a88",
        type: "invoice.paid",
        data: { object: { number: "INV-2055", amount: 945000, paid_at: "2026-12-05T16:12:00Z" } },
      }),
      daysAgo: 2.2,
      replayCount: 0,
      invalid: true,
    },
    {
      eventId: "evt_sub_2c11",
      body: JSON.stringify({
        id: "evt_sub_2c11",
        type: "subscription.updated",
        data: { object: { plan: "growth", seats: 14, status: "active" } },
      }),
      daysAgo: 3.6,
      replayCount: 1,
      invalid: false,
    },
    {
      eventId: "evt_test_0d4e",
      body: JSON.stringify({ id: "evt_test_0d4e", type: "ping", data: { ok: true } }),
      daysAgo: 5.1,
      replayCount: 2,
      invalid: false,
    },
  ];

  for (const event of events) {
    const signature = event.invalid ? "deadbeef".repeat(8) : signPayload(event.body);
    const headers = {
      "content-type": "application/json",
      "user-agent": "Acme-Pay-Webhooks/2.4",
      "x-signature": signature,
      "x-event-id": event.eventId,
    };

    insert.run(
      event.eventId,
      "/api/demos/webhook-inspector/receive",
      JSON.stringify(headers),
      event.body,
      Buffer.byteLength(event.body, "utf8"),
      signature,
      verifySignature(event.body, signature) ? 1 : 0,
      isoDaysAgo(event.daysAgo),
      event.replayCount,
    );
  }
}

function seedMeetings(db: Database.Database) {
  const insert = db.prepare(
    `INSERT INTO meeting_digests (title, meeting_date, attendees_json, transcript, source, summary,
       decisions_json, actions_json, risks_json, created_at)
     VALUES (?, ?, ?, ?, 'seed', ?, ?, ?, ?, ?)`,
  );

  for (const meeting of MEETING_SEEDS) {
    const digest = buildDigest(meeting.transcript);
    const createdAt = isoDaysAgo(meeting.daysAgo);

    insert.run(
      meeting.title,
      createdAt,
      JSON.stringify(digest.attendees),
      meeting.transcript,
      digest.summary,
      JSON.stringify(digest.decisions),
      JSON.stringify(digest.actions),
      JSON.stringify(digest.risks),
      createdAt,
    );
  }
}
