import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeftRight } from "lucide-react";
import { DemoHeader } from "@/components/ui/demo-header";
import { Panel } from "@/components/ui/panel";
import { StatTile } from "@/components/ui/stat-tile";
import { StatusPill } from "@/components/ui/status-pill";
import {
  getActivityForClient,
  getAdminOverview,
  getClientById,
  getClients,
  getInvoicesForClient,
  getProjectsForClient,
} from "@/db/queries/portal";
import { getDemo } from "@/lib/demos";
import { formatCurrency, formatDate, initials, invoiceState } from "@/lib/format";
import { getSession } from "@/lib/auth";
import { ActivityFeed } from "./activity-feed";
import { AdminView } from "./admin-view";
import { InvoiceList } from "./invoice-list";
import { ProjectsSection } from "./projects-section";
import { logoutAction } from "./actions";

export const metadata = { title: "Client Portal" };
export const dynamic = "force-dynamic";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function PortalActions({
  isAdminSession,
  isAdminView,
  clientId,
}: {
  isAdminSession: boolean;
  isAdminView: boolean;
  clientId: number;
}) {
  const tabClass = (active: boolean) =>
    `px-2.5 py-1 text-[11.5px] transition-colors ${
      active ? "bg-raised text-ink" : "text-muted hover:text-ink"
    }`;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {isAdminSession && (
        <div
          role="group"
          aria-label="Portal view"
          className="flex items-center border border-line p-0.5"
        >
          <Link
            href={`/demos/client-portal?view=client&client=${clientId}`}
            aria-current={!isAdminView ? "page" : undefined}
            className={tabClass(!isAdminView)}
          >
            Client view
          </Link>
          <Link
            href="/demos/client-portal?view=admin"
            aria-current={isAdminView ? "page" : undefined}
            className={tabClass(isAdminView)}
          >
            Studio admin
          </Link>
        </div>
      )}

      <form action={logoutAction}>
        <button type="submit" className="btn btn-outline">
          Sign out
        </button>
      </form>
    </div>
  );
}

export default async function ClientPortalPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const session = await getSession();
  if (!session) redirect("/demos/client-portal/login");

  const params = await searchParams;
  const demo = getDemo("client-portal");
  if (!demo) notFound();

  const isAdminSession = session.role === "admin";
  const isAdminView = isAdminSession && first(params.view) === "admin";

  if (isAdminView) {
    const overview = getAdminOverview();

    return (
      <div>
        <DemoHeader
          demo={demo}
          description="The studio side of the portal: receivables aging, client exposure and the invoices that still need chasing. Marking an invoice paid writes to SQLite and the client's activity feed."
          actions={<PortalActions isAdminSession isAdminView clientId={1} />}
          meta={[
            { label: "Signed in", value: `${session.name} · studio admin` },
            { label: "Scope", value: `${overview.totals.clientCount} client accounts` },
            {
              label: "Open receivables",
              value: formatCurrency(overview.totals.outstandingCents, { whole: true }),
            },
            { label: "Data", value: "SQLite · seeded certificate" },
          ]}
        />
        <AdminView overview={overview} />
      </div>
    );
  }

  const requestedClientId = Number(first(params.client));
  const clientId =
    isAdminSession && Number.isFinite(requestedClientId) && requestedClientId > 0
      ? requestedClientId
      : session.clientId;

  if (!clientId) redirect("/demos/client-portal/login");

  const client = getClientById(clientId);
  if (!client) notFound();

  const projects = getProjectsForClient(clientId);
  const invoices = getInvoicesForClient(clientId);
  const activity = getActivityForClient(clientId, 10);

  const now = Date.now();
  const sent = invoices.filter((invoice) => invoice.status === "sent");
  const overdue = sent.filter((invoice) => new Date(invoice.dueAt).getTime() < now);
  const paid = invoices.filter((invoice) => invoice.status === "paid");
  const activeProjects = projects.filter((project) => project.status === "active");
  const activeMilestones = projects
    .flatMap((project) => project.milestones)
    .filter((milestone) => milestone.status === "active");

  const nextInvoice = [...sent].sort(
    (a, b) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime(),
  )[0];

  const oldestOverdueDays =
    overdue.length > 0
      ? Math.max(
          ...overdue.map((invoice) =>
            Math.max(
              0,
              Math.round((now - new Date(invoice.dueAt).getTime()) / 86_400_000),
            ),
          ),
        )
      : 0;

  const outstandingCents = sent.reduce((sum, invoice) => sum + invoice.totalCents, 0);
  const overdueCents = overdue.reduce((sum, invoice) => sum + invoice.totalCents, 0);
  const collectedCents = paid.reduce((sum, invoice) => sum + invoice.totalCents, 0);
  const clientList = isAdminSession ? getClients() : [];

  return (
    <div>
      <DemoHeader
        demo={demo}
        description="A signed-in account area for the people paying the invoices: milestones with money attached, invoice states that explain themselves, and one activity log instead of a forwarded email chain."
        actions={
          <PortalActions isAdminSession={isAdminSession} isAdminView={false} clientId={clientId} />
        }
        meta={[
          {
            label: "Signed in",
            value: `${session.name} · ${session.role === "admin" ? "studio admin" : "client"}`,
          },
          { label: "Account", value: client.name },
          { label: "Session", value: "Signed cookie · 12 hours" },
          { label: "Data", value: "SQLite · self-seeded" },
        ]}
      />

      <div className="mt-8 flex flex-col gap-6">
        {isAdminSession && (
          <div className="flex flex-wrap items-center justify-between gap-3 border border-[#4a3a20] bg-[#17140e] px-4 py-2.5 text-[11.5px] text-accent">
            <span className="flex items-center gap-2">
              <ArrowLeftRight className="size-3.5" aria-hidden="true" />
              Admin mode — viewing {client.name} exactly as the client sees it.
            </span>
            <Link href="/demos/client-portal?view=admin" className="link-underline">
              Switch account in studio view
            </Link>
          </div>
        )}

        <div className="flex flex-col gap-4 border-b border-line pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-start gap-4">
            <span className="flex size-12 shrink-0 items-center justify-center border border-line-strong font-display text-[17px] text-muted">
              {initials(client.name)}
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-[24px] leading-none tracking-tight">
                  {client.name}
                </h2>
                <StatusPill tone="positive" dot>
                  Client since {client.since}
                </StatusPill>
              </div>
              <p className="mt-2 text-[12px] text-muted">
                {client.industry} · {client.location} · {client.contactName},{" "}
                {client.contactRole}
              </p>
            </div>
          </div>

          <div className="text-[11px] leading-relaxed text-faint sm:text-right">
            <p>
              Account manager <span className="text-ink">Joshua Mcallister</span>
            </p>
            <p className="mt-0.5">{client.contactEmail}</p>
            {isAdminSession && (
              <p className="mt-2 text-[10.5px]">
                Other accounts:{" "}
                {clientList
                  .filter((row) => row.id !== client.id)
                  .slice(0, 3)
                  .map((row, index) => (
                    <span key={row.id}>
                      {index > 0 && <span className="text-line-strong"> · </span>}
                      <Link
                        href={`/demos/client-portal?view=client&client=${row.id}`}
                        className="link-underline text-muted hover:text-ink"
                      >
                        {row.name.replace(/ Inc\.| Co\./, "")}
                      </Link>
                    </span>
                  ))}
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-px border border-line bg-line lg:grid-cols-4">
          <StatTile
            label="Active projects"
            value={String(activeProjects.length).padStart(2, "0")}
            note={`${activeMilestones.length} milestone${activeMilestones.length === 1 ? "" : "s"} in build`}
          />
          <StatTile
            label="Outstanding"
            value={formatCurrency(outstandingCents, { whole: true })}
            note={`${sent.length} invoice${sent.length === 1 ? "" : "s"} open`}
          />
          <StatTile
            label="Overdue"
            value={formatCurrency(overdueCents, { whole: true })}
            note={
              overdue.length > 0
                ? `${oldestOverdueDays} days past due on the oldest`
                : "Nothing past due"
            }
            tone={overdueCents > 0 ? "danger" : "default"}
          />
          <StatTile
            label="Paid to date"
            value={formatCurrency(collectedCents, { whole: true })}
            note={`${paid.length} invoices settled`}
            tone="positive"
          />
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-6">
            <Panel
              title="Projects"
              caption="Milestones and the value attached to each stage. Expand a project for detail."
              action={
                <span className="chip">{projects.length} contracts</span>
              }
              bodyClassName="px-5 py-0"
            >
              <ProjectsSection projects={projects} />
            </Panel>

            <Panel
              title="Invoices"
              caption="Net 30. Select a row to see line items and payment history."
              bodyClassName="px-5 py-2"
            >
              <InvoiceList invoices={invoices} />
            </Panel>
          </div>

          <div className="flex min-w-0 flex-col gap-6">
            <Panel title="Next payment" caption="Earliest open invoice">
              {nextInvoice ? (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-display text-[30px] leading-none tracking-tight">
                      {formatCurrency(nextInvoice.totalCents, { whole: true })}
                    </p>
                    <StatusPill
                      tone={
                        invoiceState(nextInvoice.status, nextInvoice.dueAt) === "overdue"
                          ? "danger"
                          : "accent"
                      }
                      dot
                    >
                      {invoiceState(nextInvoice.status, nextInvoice.dueAt) === "overdue"
                        ? "Overdue"
                        : "Due"}
                    </StatusPill>
                  </div>
                  <p className="mt-2 text-[11.5px] text-muted">
                    {nextInvoice.number} · {formatDate(nextInvoice.dueAt)}
                  </p>
                  <p className="mt-3 border-t border-line pt-3 text-[10.5px] leading-relaxed text-faint">
                    {nextInvoice.projectName ?? "General"} — net 30 from the issue date. Invoice
                    PDFs are available from the studio on request.
                  </p>
                </>
              ) : (
                <p className="text-[12px] leading-relaxed text-muted">
                  No open invoices. Every issued invoice has been settled.
                </p>
              )}
            </Panel>

            <Panel
              title="Activity"
              caption={`${activity.length} most recent events`}
              bodyClassName="px-5 py-4"
            >
              <ActivityFeed entries={activity} />
            </Panel>
          </div>
        </div>
      </div>
    </div>
  );
}
