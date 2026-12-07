import { Skeleton } from "@/components/ui/skeleton";

export default function QuoteBuilderLoading() {
  return (
    <div aria-busy="true" aria-live="polite" className="flex flex-col gap-8">
      <div>
        <Skeleton className="h-2.5 w-28" />
        <Skeleton className="mt-5 h-10 w-64 max-w-full" />
        <Skeleton className="mt-4 h-3.5 w-full max-w-xl" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.92fr)]">
        <div className="flex flex-col gap-5">
          <Skeleton className="h-[300px] w-full" />
          <Skeleton className="h-[260px] w-full" />
          <Skeleton className="h-[200px] w-full" />
        </div>
        <Skeleton className="h-[720px] w-full" />
      </div>
      <span className="sr-only">Loading the quote builder…</span>
    </div>
  );
}
