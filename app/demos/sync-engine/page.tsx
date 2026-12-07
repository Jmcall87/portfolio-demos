import { DemoHeader } from "@/components/ui/demo-header";
import {
  getLatestSyncRun,
  getSyncDecisions,
  getSyncPairs,
  getSyncRuns,
  getSystemCounts,
} from "@/db/queries/sync";
import { getDemo } from "@/lib/demos";
import { formatDateTime } from "@/lib/format";
import { SyncWorkspace } from "./workspace";

export const metadata = { title: "Sync Engine" };
export const dynamic = "force-dynamic";

export default function SyncEnginePage() {
  const demo = getDemo("sync-engine");
  const run = getLatestSyncRun();
  const pairs = run ? getSyncPairs(run.id) : [];
  const decisions = run ? getSyncDecisions(run.id) : [];
  const runs = getSyncRuns();
  const counts = getSystemCounts();

  const open = pairs.filter((pair) => pair.status !== "matched" && !pair.resolution).length;

  return (
    <div>
      <DemoHeader
        demo={demo!}
        description="A storefront and an accounting export disagree about price, stock and existence. A matching run pairs the records, flags every difference, and keeps a written decision for each one."
        actions={<span className="chip">Storefront ↔ Accounting</span>}
        meta={[
          { label: "Storefront rows", value: `${counts.shop}` },
          { label: "Accounting rows", value: `${counts.accounting}` },
          { label: "Last run", value: run ? formatDateTime(run.startedAt) : "No runs yet" },
          { label: "Needs a decision", value: `${open} open · ${runs.length} runs kept` },
        ]}
      />

      <SyncWorkspace
        run={run}
        pairs={pairs}
        decisions={decisions}
        runs={runs}
        counts={counts}
      />
    </div>
  );
}
