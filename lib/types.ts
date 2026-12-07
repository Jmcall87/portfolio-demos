export type InvoiceStatus = "draft" | "sent" | "paid";
export type InvoiceState = InvoiceStatus | "overdue";

export interface ClientProfile {
  id: number;
  name: string;
  contactName: string;
  contactEmail: string;
  contactRole: string;
  industry: string;
  location: string;
  since: string;
}

export interface SessionUser {
  id: number;
  name: string;
  email: string;
  role: "client" | "admin";
  clientId: number | null;
}

export interface Milestone {
  id: number;
  title: string;
  detail: string;
  status: "done" | "active" | "upcoming";
  amountCents: number;
  dueDate: string;
}

export interface ProjectSummary {
  id: number;
  name: string;
  summary: string;
  status: "active" | "completed" | "paused";
  budgetCents: number;
  startDate: string;
  targetDate: string;
  milestones: Milestone[];
}

export interface InvoiceLine {
  id: number;
  description: string;
  quantity: number;
  unitCents: number;
}

export interface InvoiceSummary {
  id: number;
  number: string;
  status: InvoiceStatus;
  subtotalCents: number;
  totalCents: number;
  issuedAt: string;
  dueAt: string;
  paidAt: string | null;
  memo: string;
  projectName: string | null;
  clientName: string;
}

export interface InvoiceWithLines extends InvoiceSummary {
  lines: InvoiceLine[];
}

export interface ActivityEntry {
  id: number;
  actor: string;
  kind: "milestone" | "invoice" | "note" | "deploy" | "file" | "comment";
  body: string;
  createdAt: string;
  projectName: string | null;
}

export interface AdminClientRow {
  id: number;
  name: string;
  contactName: string;
  contactEmail: string;
  industry: string;
  location: string;
  since: string;
  activeProjects: number;
  outstandingCents: number;
  overdueCents: number;
  lifetimeCents: number;
}

export interface AgingBucket {
  label: string;
  amountCents: number;
  count: number;
}

export interface MonthlyBilled {
  month: string;
  billedCents: number;
}

export interface AdminOverview {
  totals: {
    outstandingCents: number;
    overdueCents: number;
    draftCents: number;
    paid90dCents: number;
    activeProjects: number;
    clientCount: number;
  };
  clients: AdminClientRow[];
  invoices: InvoiceSummary[];
  aging: AgingBucket[];
  monthly: MonthlyBilled[];
}

export interface DocumentSummary {
  id: number;
  title: string;
  kind: string;
  source: "seed" | "upload" | "paste";
  pages: number;
  wordCount: number;
  createdAt: string;
  chunkCount: number;
}

export interface ChunkRow {
  id: number;
  documentId: number;
  documentTitle: string;
  documentKind: string;
  ordinal: number;
  heading: string;
  content: string;
}

export interface RetrievedChunk extends ChunkRow {
  score: number;
}

export type TicketStatus = "open" | "pending" | "resolved";
export type TicketPriority = "urgent" | "high" | "normal" | "low";
export type TicketCategory =
  | "Billing"
  | "Bug report"
  | "Account access"
  | "Feature request"
  | "Integration"
  | "Delivery";

export interface Ticket {
  id: number;
  reference: string;
  subject: string;
  body: string;
  customerName: string;
  customerEmail: string;
  company: string;
  channel: "email" | "chat" | "form";
  status: TicketStatus;
  category: TicketCategory | null;
  priority: TicketPriority | null;
  sentiment: string;
  confidence: number | null;
  rationale: string | null;
  draftReply: string | null;
  aiState: "pending" | "ready";
  assignee: string | null;
  slaMinutes: number;
  slaDueAt: string;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
  replyCount: number;
}

export interface TicketMessage {
  id: number;
  author: "customer" | "agent";
  body: string;
  createdAt: string;
}

export interface OutboxEntry {
  id: number;
  ticketId: number;
  reference: string;
  toEmail: string;
  subject: string;
  body: string;
  sentAt: string;
  company: string;
}

export interface TriageStats {
  open: number;
  urgent: number;
  breached: number;
  pendingAi: number;
  resolved: number;
}

export interface QuoteItem {
  id?: number;
  description: string;
  quantity: number;
  unitCents: number;
}

export type QuoteStatus = "draft" | "sent" | "accepted";
export type DiscountKind = "none" | "fixed" | "percent";

export interface QuoteSummary {
  id: number;
  number: string;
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
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  createdAt: string;
}

export interface QuoteRecord extends QuoteSummary {
  items: QuoteItem[];
}

// ---------------------------------------------------------------- invoice extraction

export interface ExtractionLine {
  id?: number;
  description: string;
  quantity: number;
  unitCents: number;
}

export interface ExtractionConfidence {
  supplier: number;
  invoiceNumber: number;
  invoiceDate: number;
  dueDate: number;
  subtotal: number;
  tax: number;
  total: number;
  lines: number;
}

/** A parsed but unsaved invoice, returned by the extraction route. */
export interface ExtractionDraft {
  supplier: string;
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  currency: string;
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  confidence: ExtractionConfidence;
  lines: ExtractionLine[];
  rawCharacters: number;
  warnings: string[];
}

export interface InvoiceExtraction {
  id: number;
  supplier: string;
  invoiceNumber: string;
  invoiceDate: string | null;
  dueDate: string | null;
  currency: string;
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  confidence: ExtractionConfidence;
  source: "upload" | "paste" | "seed";
  createdAt: string;
  lines: ExtractionLine[];
}

export interface SupplierMonthTotal {
  supplier: string;
  month: string;
  totalCents: number;
  invoices: number;
}

// ---------------------------------------------------------------- sync engine

export type SyncStatus =
  | "matched"
  | "price_drift"
  | "quantity_drift"
  | "missing_shop"
  | "missing_accounting"
  | "duplicate";

export type SyncResolution = "shop" | "accounting" | "ignored";

export interface SyncPair {
  id: number;
  runId: number;
  sku: string;
  name: string;
  shopPriceCents: number | null;
  accountingPriceCents: number | null;
  shopQty: number | null;
  accountingQty: number | null;
  status: SyncStatus;
  detail: string;
  resolution: SyncResolution | null;
  resolvedAt: string | null;
  note: string | null;
}

export interface SyncRun {
  id: number;
  startedAt: string;
  durationMs: number;
  total: number;
  matched: number;
  mismatched: number;
  resolved: number;
}

export interface SyncDecision {
  id: number;
  runId: number;
  sku: string;
  action: string;
  note: string | null;
  createdAt: string;
}

export interface SyncSystemRecord {
  sku: string;
  name: string;
  priceCents: number;
  qty: number;
  updatedAt: string;
}

// ---------------------------------------------------------------- reorder ops

export interface StockItem {
  id: number;
  sku: string;
  name: string;
  category: string;
  supplier: string;
  supplierEmail: string;
  unit: string;
  onHand: number;
  reorderPoint: number;
  reorderQty: number;
  unitCostCents: number;
  leadDays: number;
  usage30d: number;
  daysCover: number | null;
}

export interface PurchaseOrderLine {
  id?: number;
  itemId: number | null;
  sku: string;
  name: string;
  quantity: number;
  unitCostCents: number;
}

export interface PurchaseOrder {
  id: number;
  number: string;
  supplier: string;
  status: "draft" | "sent";
  createdAt: string;
  sentAt: string | null;
  totalCents: number;
  notes: string;
  lines: PurchaseOrderLine[];
}

export interface PoOutboxEntry {
  id: number;
  poId: number;
  number: string;
  supplier: string;
  toEmail: string;
  subject: string;
  totalCents: number;
  sentAt: string;
}

// ---------------------------------------------------------------- api console

export type ApiOrderStatus = "pending" | "paid" | "shipped" | "cancelled";

export interface ApiOrderItem {
  id?: number;
  sku: string;
  description: string;
  quantity: number;
  unitCents: number;
}

export interface ApiOrder {
  id: number;
  reference: string;
  customer: string;
  email: string;
  status: ApiOrderStatus;
  totalCents: number;
  currency: string;
  createdAt: string;
  updatedAt: string;
  items: ApiOrderItem[];
}

export interface ApiRequestLog {
  id: number;
  method: string;
  path: string;
  status: number;
  durationMs: number;
  requestBody: string;
  responseBody: string;
  createdAt: string;
}

// ---------------------------------------------------------------- webhook inspector

export interface WebhookEvent {
  id: number;
  eventId: string;
  method: string;
  path: string;
  headers: Record<string, string>;
  body: string;
  contentType: string;
  sizeBytes: number;
  signature: string;
  signatureValid: boolean | null;
  receivedAt: string;
  source: "seed" | "endpoint" | "replay";
  replayCount: number;
}

// ---------------------------------------------------------------- meeting digest

export interface DigestAction {
  task: string;
  owner: string;
  due: string | null;
  evidence: string;
}

export interface MeetingDigest {
  id: number;
  title: string;
  meetingDate: string;
  attendees: string[];
  transcript: string;
  source: "seed" | "paste" | "upload";
  summary: string;
  decisions: string[];
  actions: DigestAction[];
  risks: string[];
  createdAt: string;
}

export interface DigestDraft {
  summary: string;
  decisions: string[];
  actions: DigestAction[];
  risks: string[];
  attendees: string[];
  wordCount: number;
}
