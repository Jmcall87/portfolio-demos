export interface ParsedChunk {
  heading: string;
  content: string;
}

export function cleanExtractedText(text: string): string {
  return text
    .replace(/\u0000/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/-\n(?=[a-z])/g, "")
    .replace(/([^\n.!?:;])\n(?=[a-z(])/g, "$1 ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function splitLongParagraph(paragraph: string, max = 900): string[] {
  if (paragraph.length <= max) return [paragraph];

  const sentences = paragraph.split(/(?<=[.!?])\s+/);
  const pieces: string[] = [];
  let buffer = "";

  for (const sentence of sentences) {
    if (buffer && `${buffer} ${sentence}`.length > max) {
      pieces.push(buffer.trim());
      buffer = sentence;
    } else {
      buffer = `${buffer} ${sentence}`.trim();
    }
  }

  if (buffer.trim()) pieces.push(buffer.trim());
  return pieces;
}

/**
 * Splits extracted text into ~700–950 character chunks on paragraph boundaries,
 * keeping short standalone lines (like numbered section titles) as headings.
 */
export function chunkText(text: string): ParsedChunk[] {
  const cleaned = cleanExtractedText(text);
  if (!cleaned) return [];

  const paragraphs = cleaned
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);

  const chunks: ParsedChunk[] = [];
  let heading: string | null = null;
  let buffer = "";

  const flush = () => {
    if (!buffer.trim()) {
      heading = null;
      return;
    }
    chunks.push({
      heading: heading ?? `Section ${chunks.length + 1}`,
      content: buffer.trim(),
    });
    buffer = "";
    heading = null;
  };

  for (const paragraph of paragraphs) {
    const looksLikeHeading =
      paragraph.length <= 80 &&
      !/[.!?]$/.test(paragraph) &&
      /^[A-Z0-9]/.test(paragraph) &&
      !paragraph.includes("\n");

    if (looksLikeHeading) {
      flush();
      heading = paragraph;
      continue;
    }

    for (const piece of splitLongParagraph(paragraph)) {
      if (buffer && buffer.length + piece.length + 2 > 950) flush();
      buffer = buffer ? `${buffer}\n\n${piece}` : piece;
    }
  }

  flush();

  return chunks.filter((chunk) => chunk.content.length >= 40);
}

export function deriveTitle(fileName: string | null, text: string): string {
  if (fileName) {
    const withoutExtension = fileName.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
    if (withoutExtension.length > 2) {
      return withoutExtension.replace(/\b\w/g, (letter) => letter.toUpperCase()).slice(0, 90);
    }
  }

  const firstLine = text.trim().split(/\n/)[0]?.trim() ?? "Pasted document";
  return firstLine.length > 70 ? `${firstLine.slice(0, 70).trimEnd()}…` : firstLine;
}
