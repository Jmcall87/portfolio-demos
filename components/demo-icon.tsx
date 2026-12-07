import {
  AudioLines,
  FileSearch,
  Inbox,
  KeyRound,
  LayoutGrid,
  LayoutDashboard,
  PackageSearch,
  ReceiptText,
  RefreshCw,
  ScanText,
  Webhook,
  type LucideIcon,
} from "lucide-react";

const ICONS: Record<string, LucideIcon> = {
  "client-portal": LayoutDashboard,
  "doc-qa": FileSearch,
  "triage-inbox": Inbox,
  "quote-builder": ReceiptText,
  "meeting-digest": AudioLines,
  "invoice-extractor": ScanText,
  "webhook-inspector": Webhook,
  "api-console": KeyRound,
  "sync-engine": RefreshCw,
  "reorder-ops": PackageSearch,
};

export function DemoIcon({
  slug,
  className,
}: {
  slug: string;
  className?: string;
}) {
  const Icon = ICONS[slug] ?? LayoutGrid;
  return <Icon className={className} aria-hidden="true" strokeWidth={1.5} />;
}
