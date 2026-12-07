import { classNames } from "@/lib/format";

type Tone = "neutral" | "positive" | "warning" | "danger" | "accent";

const TONES: Record<Tone, string> = {
  neutral: "border-line text-muted",
  positive: "border-[#2d4635] text-ok",
  warning: "border-[#4a3a20] text-accent",
  danger: "border-[#4a2c26] text-danger",
  accent: "border-[#4a3a20] text-accent",
};

const DOTS: Record<Tone, string> = {
  neutral: "bg-muted",
  positive: "bg-ok",
  warning: "bg-accent",
  danger: "bg-danger",
  accent: "bg-accent",
};

export function StatusPill({
  tone = "neutral",
  children,
  dot = false,
  className,
}: {
  tone?: Tone;
  children: React.ReactNode;
  dot?: boolean;
  className?: string;
}) {
  return (
    <span
      className={classNames(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-[3px] text-[10.5px] font-medium leading-none tracking-[0.02em]",
        TONES[tone],
        className,
      )}
    >
      {dot && <span className={classNames("size-1.5 rounded-full", DOTS[tone])} aria-hidden="true" />}
      {children}
    </span>
  );
}
