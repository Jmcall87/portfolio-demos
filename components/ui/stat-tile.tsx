import { classNames } from "@/lib/format";

export function StatTile({
  label,
  value,
  note,
  tone = "default",
  className,
}: {
  label: string;
  value: string;
  note?: string;
  tone?: "default" | "danger" | "accent" | "positive";
  className?: string;
}) {
  const valueTone =
    tone === "danger"
      ? "text-danger"
      : tone === "accent"
        ? "text-accent"
        : tone === "positive"
          ? "text-ok"
          : "text-ink";

  return (
    <div className={classNames("bg-canvas p-4 sm:p-5", className)}>
      <p className="eyebrow">{label}</p>
      <p className={classNames("mt-2 font-display text-[26px] leading-none tracking-tight", valueTone)}>
        {value}
      </p>
      {note && <p className="mt-2 text-[10.5px] leading-snug text-faint">{note}</p>}
    </div>
  );
}
