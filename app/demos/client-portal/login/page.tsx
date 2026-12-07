import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Check } from "lucide-react";
import { getSession } from "@/lib/auth";
import { LoginForm } from "./login-form";

export const metadata = { title: "Client sign-in" };
export const dynamic = "force-dynamic";

const POINTS = [
  "Milestones with the value billed at each stage",
  "Invoices with paid, sent and overdue states",
  "One activity log instead of five email threads",
  "Studio admin mode for the whole portfolio",
];

export default async function ClientPortalLoginPage() {
  const session = await getSession();
  if (session) redirect("/demos/client-portal");

  return (
    <div className="mx-auto max-w-4xl">
      <Link
        href="/demos/client-portal"
        className="inline-flex items-center gap-1.5 text-[11.5px] text-faint transition-colors hover:text-ink"
      >
        <ArrowLeft className="size-3.5" aria-hidden="true" />
        Back to the demo
      </Link>

      <div className="mt-6 grid overflow-hidden border border-line lg:grid-cols-[1.05fr_1fr]">
        <div className="relative hidden flex-col justify-between border-r border-line bg-surface p-8 lg:flex">
          <div>
            <span className="eyebrow">Demo 01 · Client portal</span>
            <h1 className="mt-4 font-display text-[38px] leading-[1.02] tracking-[-0.025em]">
              The account area your retainer clients keep asking for.
            </h1>
            <p className="mt-4 text-[13px] leading-relaxed text-muted">
              A private view of Meridian Labs’ engagement: what is in build, what has been
              invoiced, and every decision in between. Sign in as the client or as the studio.
            </p>
          </div>

          <ul className="mt-8 space-y-2.5">
            {POINTS.map((point) => (
              <li key={point} className="flex items-start gap-2.5 text-[12.5px] text-muted">
                <Check className="mt-0.5 size-3.5 shrink-0 text-accent" aria-hidden="true" />
                {point}
              </li>
            ))}
          </ul>

          <p className="mt-8 border-t border-line pt-4 text-[10.5px] leading-relaxed text-faint">
            This is a demonstration environment with seeded data. No real client information is
            stored, and the session cookie expires after twelve hours.
          </p>
        </div>

        <div className="bg-canvas p-5 sm:p-8">
          <div className="lg:hidden">
            <span className="eyebrow">Demo 01 · Client portal</span>
            <h1 className="mt-2 font-display text-[28px] leading-tight tracking-tight">
              Client access
            </h1>
          </div>
          <div className="mt-4 lg:mt-0">
            <LoginForm />
          </div>
        </div>
      </div>
    </div>
  );
}
