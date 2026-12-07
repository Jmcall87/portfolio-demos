import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] max-w-xl flex-col justify-center">
      <span className="eyebrow">404 · Not on the shelf</span>
      <h1 className="mt-4 font-display text-[42px] leading-none tracking-tight">
        That page isn’t here.
      </h1>
      <p className="mt-4 text-[14px] leading-relaxed text-muted">
        The demo may have moved, or the URL is slightly off. Every working demo is listed on the
        gallery — start there.
      </p>
      <div className="mt-7">
        <Link href="/" className="btn btn-accent">
          Back to the gallery
        </Link>
      </div>
    </div>
  );
}
