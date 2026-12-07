import { ShieldCheck } from "lucide-react";
import { DemoHeader } from "@/components/ui/demo-header";
import { getCorpusStats, getDocuments } from "@/db/queries/documents";
import { providerInfo } from "@/lib/ai/provider";
import { getDemo } from "@/lib/demos";
import { DocQaWorkspace } from "./workspace";

export const metadata = { title: "Document Q&A" };
export const dynamic = "force-dynamic";

export default function DocQaPage() {
  const demo = getDemo("doc-qa");
  const documents = getDocuments();
  const stats = getCorpusStats();
  const provider = providerInfo();

  return (
    <div>
      <DemoHeader
        demo={demo!}
        description="A cited question-answering layer over a small policy library. Ingest a PDF or paste text, ask in plain English, and check every claim against the passage it came from."
        actions={
          <span className="chip">
            <ShieldCheck className="size-3 text-accent" aria-hidden="true" />
            No API key required
          </span>
        }
        meta={[
          {
            label: "Provider",
            value: provider.mode === "live" ? `OpenAI · ${provider.model}` : "Deterministic mock",
          },
          {
            label: "Index",
            value: `${stats.documentCount} documents · ${stats.chunkCount} passages`,
          },
          { label: "Retrieval", value: "Keyword + IDF · top 4" },
          { label: "Ingestion", value: "PDF text extraction · ~900 char chunks" },
        ]}
      />

      <DocQaWorkspace
        documents={documents}
        stats={stats}
        provider={provider.mode === "live" ? "live" : "mock"}
        model={provider.model}
      />
    </div>
  );
}
