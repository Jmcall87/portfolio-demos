"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { markInvoicePaidAction } from "./actions";

export function AdminInvoiceAction({
  invoiceId,
  number,
}: {
  invoiceId: number;
  number: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        className="btn btn-ghost h-7 px-2 text-[10.5px]"
        disabled={pending}
        aria-label={`Mark ${number} as paid`}
        onClick={() => {
          setError(null);
          startTransition(async () => {
            const result = await markInvoicePaidAction(invoiceId);
            if (!result.ok) {
              setError(result.error ?? "Could not update the invoice.");
              return;
            }
            router.refresh();
          });
        }}
      >
        {pending ? "Saving…" : "Mark paid"}
      </button>
      {error && (
        <span role="alert" className="max-w-[10rem] text-right text-[9.5px] text-danger">
          {error}
        </span>
      )}
    </div>
  );
}
