import { NextResponse } from "next/server";
import { createDocument } from "@/db/queries/documents";
import { chunkText, deriveTitle } from "@/lib/ai/ingest";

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
  const pastedText = form.get("text");
  const requestedTitle = form.get("title");

  const title =
    typeof requestedTitle === "string" && requestedTitle.trim().length > 1
      ? requestedTitle.trim().slice(0, 120)
      : null;

  try {
    if (file instanceof File && file.size > 0) {
      if (file.size > MAX_BYTES) {
        return NextResponse.json(
          { error: "That PDF is over 8 MB. Try a smaller file or paste the text." },
          { status: 413 },
        );
      }

      const isPdf =
        file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");

      if (!isPdf) {
        return NextResponse.json(
          { error: "Only PDF files are supported here. Paste text for anything else." },
          { status: 415 },
        );
      }

      const buffer = new Uint8Array(await file.arrayBuffer());
      let extracted = "";
      let pages = 1;

      try {
        const { extractText } = await import("unpdf");
        const result = await extractText(buffer, { mergePages: true });
        extracted = Array.isArray(result.text) ? result.text.join("\n\n") : result.text;
        pages = result.totalPages ?? 1;
      } catch {
        return NextResponse.json(
          {
            error:
              "That PDF couldn't be read. Scanned documents need OCR — paste the text instead.",
          },
          { status: 422 },
        );
      }

      if (extracted.trim().length < 150) {
        return NextResponse.json(
          {
            error:
              "There wasn't enough selectable text in that PDF. If it's a scan, paste the text instead.",
          },
          { status: 422 },
        );
      }

      const chunks = chunkText(extracted);
      if (chunks.length === 0) {
        return NextResponse.json(
          { error: "No usable sections were found in that document." },
          { status: 422 },
        );
      }

      const document = createDocument({
        title: title ?? deriveTitle(file.name, extracted),
        kind: "PDF",
        source: "upload",
        pages,
        chunks,
      });

      return NextResponse.json({ document }, { status: 201 });
    }

    if (typeof pastedText === "string" && pastedText.trim().length >= 120) {
      const chunks = chunkText(pastedText);
      if (chunks.length === 0) {
        return NextResponse.json(
          { error: "That text was too short to index. Add at least a paragraph." },
          { status: 422 },
        );
      }

      const document = createDocument({
        title: title ?? deriveTitle(null, pastedText),
        kind: "Note",
        source: "paste",
        pages: 1,
        chunks,
      });

      return NextResponse.json({ document }, { status: 201 });
    }

    return NextResponse.json(
      { error: "Attach a PDF or paste at least a paragraph of text." },
      { status: 400 },
    );
  } catch (error) {
    console.error("document ingestion failed", error);
    return NextResponse.json(
      { error: "The document could not be indexed. Try again." },
      { status: 500 },
    );
  }
}
