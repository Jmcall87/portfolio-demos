import { Skeleton } from "@/components/ui/skeleton";

export default function PortalLoading() {
  return (
    <div aria-busy="true" aria-live="polite" className="flex flex-col gap-8">
      <div>
        <Skeleton className="h-2.5 w-28" />
        <Skeleton className="mt-5 h-10 w-72 max-w-full" />
        <Skeleton className="mt-4 h-3.5 w-full max-w-xl" />
        <Skeleton className="mt-2 h-3.5 w-2/3 max-w-md" />
      </div>

      <div className="grid grid-cols-2 gap-px border border-line bg-line lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="bg-canvas p-5">
            <Skeleton className="h-2.5 w-20" />
            <Skeleton className="mt-3 h-7 w-28" />
            <Skeleton className="mt-3 h-2.5 w-24" />
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          <Skeleton className="h-[360px] w-full" />
          <Skeleton className="h-[280px] w-full" />
        </div>
        <div className="flex flex-col gap-6">
          <Skeleton className="h-[140px] w-full" />
          <Skeleton className="h-[320px] w-full" />
        </div>
      </div>
      <span className="sr-only">Loading the client portal…</span>
    </div>
  );
}
