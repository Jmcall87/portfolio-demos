export default function Loading() {
  return (
    <div className="animate-pulse">
      <div className="skeleton h-3 w-28" />
      <div className="skeleton mt-5 h-11 w-1/2" />
      <div className="skeleton mt-4 h-4 w-full max-w-xl" />
      <div className="skeleton mt-8 h-80" />
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <div className="skeleton h-96" />
        <div className="flex flex-col gap-6">
          <div className="skeleton h-40" />
          <div className="skeleton h-40" />
        </div>
      </div>
    </div>
  );
}
