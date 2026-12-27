import { extractText } from "unpdf";
import { MAX_FILE_BYTES, MAX_TEXT_CHARS } from "./limits";
import type { ParseEngine } from "./types";

export async function extractDocumentText(input: {
  fileBytes?: Uint8Array;
  filename?: string;
  contentType?: string;
  text?: string;
}): Promise<{ text: string; pageCount?: number; parseEngine: ParseEngine }> {
  if (input.text && input.text.trim()) {
    return { text: input.text.trim().slice(0, MAX_TEXT_CHARS), parseEngine: "text" };
  }
  if (!input.fileBytes || input.fileBytes.byteLength === 0) {
    throw new Error("Upload a PDF or paste document text.");
  }
  if (input.fileBytes.byteLength > MAX_FILE_BYTES) {
    throw new Error("File is larger than 8 MB.");
  }

  const contentType = (input.contentType || "").toLowerCase();
  const filename = (input.filename || "").toLowerCase();
  const looksPdf =
    contentType.includes("pdf") ||
    filename.endsWith(".pdf") ||
    (input.fileBytes[0] === 0x25 && input.fileBytes[1] === 0x50);

  if (looksPdf) {
    const result = await extractText(input.fileBytes, { mergePages: true });
    const text = Array.isArray(result.text) ? result.text.join("\n") : String(result.text || "");
    const cleaned = text.replace(/\u0000/g, "").trim();
    if (!cleaned) {
      throw new Error("Could not read text from this PDF. Paste the contract text instead.");
    }
    return {
      text: cleaned.slice(0, MAX_TEXT_CHARS),
      pageCount: result.totalPages,
      parseEngine: "unpdf",
    };
  }

  const asText = new TextDecoder("utf-8", { fatal: false }).decode(input.fileBytes).trim();
  if (asText.length > 40 && !asText.includes("\u0000")) {
    return { text: asText.slice(0, MAX_TEXT_CHARS), parseEngine: "text" };
  }
  throw new Error("Upload a PDF or a text file, or paste the document text.");
}

export function decodeBase64(value: string): Uint8Array {
  const cleaned = value.includes(",") ? value.split(",").pop() || "" : value;
  return Uint8Array.from(Buffer.from(cleaned, "base64"));
}
