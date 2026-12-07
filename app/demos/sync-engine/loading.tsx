export default function Loading() {
  return (
    <div className="animate-pulse">
      <div className="skeleton h-3 w-28" />
      <div className="skeleton mt-5 h-11 w-1/2" />
      <div className="skeleton mt-4 h-4 w-full max-w-xl" />
      <div className="skeleton mt-8 h-24" />
      <div className="skeleton mt-6 h-20" />
      <div className="skeleton mt-4 h-96" />
    </div>
  );
}
