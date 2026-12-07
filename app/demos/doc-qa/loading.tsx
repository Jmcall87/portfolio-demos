import { Skeleton } from "@/components/ui/skeleton";

export default function DocQaLoading() {
  return (
    <div aria-busy="true" aria-live="polite" className="flex flex-col gap-8">
      <div>
        <Skeleton className="h-2.5 w-28" />
        <Skeleton className="mt-5 h-10 w-64 max-w-full" />
        <Skeleton className="mt-4 h-3.5 w-full max-w-xl" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[250px_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          <Skeleton className="h-[320px] w-full" />
          <Skeleton className="h-[64px] w-full" />
        </div>
        <Skeleton className="h-[640px] w-full" />
      </div>
      <span className="sr-only">Loading the document library…</span>
    </div>
  );
}
