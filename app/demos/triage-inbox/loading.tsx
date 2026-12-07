import { Skeleton } from "@/components/ui/skeleton";

export default function TriageLoading() {
  return (
    <div aria-busy="true" aria-live="polite" className="flex flex-col gap-8">
      <div>
        <Skeleton className="h-2.5 w-28" />
        <Skeleton className="mt-5 h-10 w-64 max-w-full" />
        <Skeleton className="mt-4 h-3.5 w-full max-w-xl" />
      </div>

      <div className="grid grid-cols-2 gap-px border border-line bg-line lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="bg-canvas p-5">
            <Skeleton className="h-2.5 w-24" />
            <Skeleton className="mt-3 h-7 w-16" />
            <Skeleton className="mt-3 h-2.5 w-28" />
          </div>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <Skeleton className="h-[560px] w-full" />
        <Skeleton className="hidden h-[420px] w-full xl:block" />
      </div>
      <span className="sr-only">Loading the support queue…</span>
    </div>
  );
}
