import {
  FileUp,
  Flag,
  MessageSquare,
  PenLine,
  Receipt,
  Rocket,
  type LucideIcon,
} from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { relativeTime } from "@/lib/format";
import type { ActivityEntry } from "@/lib/types";

const ICONS: Record<ActivityEntry["kind"], LucideIcon> = {
  milestone: Flag,
  invoice: Receipt,
  note: PenLine,
  deploy: Rocket,
  file: FileUp,
  comment: MessageSquare,
};

export function ActivityFeed({ entries }: { entries: ActivityEntry[] }) {
  if (entries.length === 0) {
    return (
      <EmptyState
        icon={PenLine}
        title="Nothing logged yet"
        description="Milestone changes, invoice events and studio notes will show up here as the work happens."
      />
    );
  }

  return (
    <ol className="border-l border-line">
      {entries.map((entry) => {
        const Icon = ICONS[entry.kind] ?? PenLine;

        return (
          <li key={entry.id} className="relative pb-5 pl-4 last:pb-0">
            <span className="absolute -left-[7px] top-0.5 flex size-3.5 items-center justify-center rounded-full border border-line bg-canvas">
              <Icon className="size-2 text-faint" strokeWidth={1.5} aria-hidden="true" />
            </span>
            <p className="text-[11.5px] leading-relaxed text-muted">
              <span className="font-medium text-ink">{entry.actor}</span> {entry.body}
            </p>
            <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[9.5px] uppercase tracking-[0.07em] text-faint">
              {entry.projectName && <span>{entry.projectName}</span>}
              {entry.projectName && <span aria-hidden="true">·</span>}
              <time dateTime={entry.createdAt}>{relativeTime(entry.createdAt)}</time>
            </p>
          </li>
        );
      })}
    </ol>
  );
}
