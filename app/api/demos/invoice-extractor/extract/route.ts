import { NextResponse } from "next/server";
import { parseInvoiceText } from "@/lib/invoice-parse";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_BYTES = 8 * 1024 * 1024;

export async function POST(request: Request) {
  let form: FormData;

  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Send a multipart form." }, { status: 400 });
  }

  const file = form.get("file");
  const pasted = form.get("text");

  try {
    let text = "";

    if (file instanceof File && file.size > 0) {
      if (file.size > MAX_BYTES) {
        return NextResponse.json({ error: "That PDF is over 8 MB." }, { status: 413 });
      }

      const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
      if (!isPdf) {
        return NextResponse.json({ error: "Upload a PDF, or paste the invoice text." }, { status: 415 });
      }

      const buffer = new Uint8Array(await file.arrayBuffer());

      try {
        const { extractText } = await import("unpdf");
        const result = await extractText(buffer, { mergePages: true });
        text = Array.isArray(result.text) ? result.text.join("\n\n") : result.text;
      } catch {
        return NextResponse.json(
          { error: "That PDF couldn't be read. Scanned invoices need OCR — paste the text instead." },
          { status: 422 },
        );
      }
    } else if (typeof pasted === "string") {
      text = pasted;
    }

    if (text.trim().length < 60) {
      return NextResponse.json(
        { error: "There wasn't enough text to read an invoice. Paste the invoice body or use a text-based PDF." },
        { status: 422 },
      );
    }

    const draft = parseInvoiceText(text);
    return NextResponse.json({ draft });
  } catch (error) {
    console.error("invoice extraction failed", error);
    return NextResponse.json({ error: "The invoice could not be read." }, { status: 500 });
  }
}
