export default function Loading() {
  return (
    <div className="animate-pulse">
      <div className="skeleton h-3 w-24" />
      <div className="skeleton mt-5 h-11 w-1/2" />
      <div className="skeleton mt-4 h-4 w-full max-w-xl" />
      <div className="mt-8 grid gap-6 xl:grid-cols-2">
        <div className="skeleton h-[520px]" />
        <div className="skeleton h-[520px]" />
      </div>
      <div className="skeleton mt-6 h-64" />
    </div>
  );
}
