"use client";

import { useEffect, useState } from "react";
import { formatDate } from "@/lib/format";
import type { TicketStatus } from "@/lib/types";

function formatDuration(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const rest = minutes % 60;

  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${rest}m`;
  if (minutes > 0) return `${minutes}m`;
  return "under a minute";
}

export function SlaCountdown({
  status,
  dueAt,
  resolvedAt,
  className = "",
}: {
  status: TicketStatus;
  dueAt: string;
  resolvedAt: string | null;
  className?: string;
}) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 15_000);
    return () => window.clearInterval(timer);
  }, []);

  if (now === null) {
    return <span className={`text-faint ${className}`}>—</span>;
  }

  if (status === "resolved" && resolvedAt) {
    const met = new Date(resolvedAt).getTime() <= new Date(dueAt).getTime();
    return (
      <span
        className={`${met ? "text-ok" : "text-danger"} ${className}`}
        title={met ? `Resolved before ${formatDate(dueAt)}` : `Target was ${formatDate(dueAt)}`}
      >
        {met ? "Met" : "Breached"}
      </span>
    );
  }

  if (status === "pending") {
    return (
      <span
        className={`text-faint ${className}`}
        title="The SLA clock pauses while waiting on the customer."
      >
        Paused
      </span>
    );
  }

  const remaining = new Date(dueAt).getTime() - now;

  if (remaining >= 0) {
    return (
      <span
        className={`${
          remaining < 30 * 60_000 ? "text-accent" : "text-muted"
        } ${className}`}
        title={`First response due ${formatDate(dueAt)}`}
      >
        {formatDuration(remaining)} left
      </span>
    );
  }

  return (
    <span
      className={`text-danger ${className}`}
      title={`Breached — was due ${formatDate(dueAt)}`}
    >
      {formatDuration(-remaining)} over
    </span>
  );
}
