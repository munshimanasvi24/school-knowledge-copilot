import "pdf-parse/worker";
import { PDFParse } from "pdf-parse";

export async function extractText(
  buffer: Buffer,
  fileName: string
): Promise<string> {
  const extension = fileName.split(".").pop()?.toLowerCase();

  if (extension === "txt" || extension === "md" || extension === "markdown") {
    return buffer.toString("utf-8").trim();
  }

  if (extension === "pdf") {
    const parser = new PDFParse({
      data: new Uint8Array(buffer),
    });

    try {
      const result = await parser.getText();
      return result.text.trim();
    } finally {
      await parser.destroy();
    }
  }

  throw new Error("Unsupported file type. Upload PDF, TXT or Markdown.");
}

export function splitIntoChunks(
  text: string,
  chunkSize = 1000,
  overlap = 150
): string[] {
  const cleanedText = text.replace(/\s+/g, " ").trim();

  if (!cleanedText) {
    return [];
  }

  const chunks: string[] = [];
  let start = 0;

  while (start < cleanedText.length) {
    let end = Math.min(start + chunkSize, cleanedText.length);

    if (end < cleanedText.length) {
      const lastSpace = cleanedText.lastIndexOf(" ", end);

      if (lastSpace > start + chunkSize * 0.6) {
        end = lastSpace;
      }
    }

    const chunk = cleanedText.slice(start, end).trim();

    if (chunk) {
      chunks.push(chunk);
    }

    if (end >= cleanedText.length) {
      break;
    }

    start = end - overlap;
  }

  return chunks;
}
