import { DemoHeader } from "@/components/ui/demo-header";
import { getQuoteById, getQuotes, nextQuoteNumber } from "@/db/queries/quotes";
import { getDemo } from "@/lib/demos";
import type { QuoteRecord } from "@/lib/types";
import { QuoteWorkspace } from "./quote-workspace";

export const metadata = { title: "Quote Builder" };
export const dynamic = "force-dynamic";

export default function QuoteBuilderPage() {
  const demo = getDemo("quote-builder");

  const savedQuotes = getQuotes()
    .map((quote) => getQuoteById(quote.id))
    .filter((quote): quote is QuoteRecord => quote !== null);

  return (
    <div>
      <div className="no-print">
        <DemoHeader
          demo={demo!}
          description="A quoting tool for a trades business: line items with quantity and unit price, tax and discount handling, a live paper preview, saved revisions and a print stylesheet that produces a clean PDF."
          actions={<span className="chip">Print-ready A4</span>}
          meta={[
            { label: "Business", value: "Northline Electric · Portland, OR" },
            { label: "Saved quotes", value: `${savedQuotes.length} in SQLite` },
            { label: "Validation", value: "Client and server" },
            { label: "Export", value: "Browser print → PDF" },
          ]}
        />
      </div>

      <QuoteWorkspace savedQuotes={savedQuotes} nextNumber={nextQuoteNumber()} />
    </div>
  );
}
