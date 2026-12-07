import { ChevronDown, FolderOpen } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { StatusPill } from "@/components/ui/status-pill";
import { formatCurrency, formatDate } from "@/lib/format";
import type { ProjectSummary } from "@/lib/types";

function toneFor(status: ProjectSummary["status"]) {
  if (status === "active") return "accent" as const;
  if (status === "completed") return "positive" as const;
  return "neutral" as const;
}

function labelFor(status: ProjectSummary["status"]) {
  if (status === "active") return "In build";
  if (status === "completed") return "Delivered";
  return "Paused";
}

export function ProjectsSection({ projects }: { projects: ProjectSummary[] }) {
  if (projects.length === 0) {
    return (
      <EmptyState
        icon={FolderOpen}
        title="No projects yet"
        description="When a statement of work is signed, the project and its milestones will appear here with the value attached to each stage."
      />
    );
  }

  return (
    <div>
      {projects.map((project, index) => {
        const done = project.milestones.filter((milestone) => milestone.status === "done").length;
        const total = project.milestones.length;
        const percent = total === 0 ? 0 : Math.round((done / total) * 100);
        const active = project.milestones.find((milestone) => milestone.status === "active");
        const current = active ?? project.milestones.find((milestone) => milestone.status === "upcoming");

        return (
          <details
            key={project.id}
            open={project.status === "active" && index === 0}
            className="group border-b border-line last:border-b-0"
          >
            <summary className="flex cursor-pointer list-none items-start gap-4 py-4 [&::-webkit-details-marker]:hidden">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-[13.5px] font-medium text-ink">{project.name}</h3>
                  <StatusPill tone={toneFor(project.status)} dot>
                    {labelFor(project.status)}
                  </StatusPill>
                </div>
                <p className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-faint">
                  {project.summary}
                </p>
                {current && (
                  <p className="mt-2 text-[11px] text-muted">
                    {active ? "Now: " : "Next: "}
                    <span className="text-ink">{current.title}</span>
                  </p>
                )}
              </div>

              <div className="w-24 shrink-0 pt-0.5 text-right sm:w-32">
                <p className="font-mono text-[10.5px] text-muted">
                  {done}/{total} · {percent}%
                </p>
                <div
                  className="mt-2 h-[3px] w-full overflow-hidden bg-line"
                  role="progressbar"
                  aria-valuenow={percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${project.name} progress`}
                >
                  <div className="h-full bg-accent" style={{ width: `${percent}%` }} />
                </div>
                <p className="mt-2 text-[10px] text-faint">
                  {formatCurrency(project.budgetCents, { whole: true })} contract
                </p>
              </div>

              <ChevronDown
                className="mt-1 size-4 shrink-0 text-faint transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>

            <div className="pb-5">
              <ol className="ml-[3px] border-l border-line">
                {project.milestones.map((milestone) => {
                  const marker =
                    milestone.status === "done"
                      ? "border-accent bg-accent"
                      : milestone.status === "active"
                        ? "border-accent bg-canvas"
                        : "border-line-strong bg-canvas";

                  return (
                    <li key={milestone.id} className="relative pb-4 pl-5 last:pb-0">
                      <span
                        className={`absolute -left-[5px] top-[5px] size-[9px] rounded-full border ${marker}`}
                        aria-hidden="true"
                      />
                      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                        <p
                          className={`text-[12.5px] ${
                            milestone.status === "upcoming" ? "text-muted" : "text-ink"
                          }`}
                        >
                          {milestone.title}
                        </p>
                        <p className="font-mono text-[10.5px] text-faint">
                          {formatCurrency(milestone.amountCents, { whole: true })}
                        </p>
                      </div>
                      <p className="mt-0.5 max-w-lg text-[11px] leading-relaxed text-faint">
                        {milestone.detail}
                      </p>
                      <p className="mt-1.5 text-[9.5px] uppercase tracking-[0.09em] text-faint">
                        {milestone.status === "done" ? "Completed" : "Target"}{" "}
                        {formatDate(milestone.dueDate, "short")}
                        {milestone.status === "active" ? " · in progress" : ""}
                      </p>
                    </li>
                  );
                })}
              </ol>
            </div>
          </details>
        );
      })}
    </div>
  );
}
