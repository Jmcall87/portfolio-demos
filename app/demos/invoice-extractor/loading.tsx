export default function Loading() {
  return (
    <div className="animate-pulse">
      <div className="skeleton h-3 w-32" />
      <div className="skeleton mt-5 h-11 w-2/3" />
      <div className="skeleton mt-4 h-4 w-full max-w-xl" />
      <div className="mt-8 grid gap-3 sm:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="skeleton h-16" />
        ))}
      </div>
      <div className="skeleton mt-6 h-52" />
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="skeleton h-72" />
        <div className="skeleton h-72" />
      </div>
    </div>
  );
}
