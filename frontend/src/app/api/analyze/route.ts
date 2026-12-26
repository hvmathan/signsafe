import { analyzeLocally } from "@/lib/analyze-local";
import { localizeReport } from "@/lib/demo-i18n";
import { isLanguageCode, type LanguageCode } from "@/lib/languages";
import { clientKey, jsonError, MAX_FILE_BYTES, MAX_TEXT_CHARS, rateLimit } from "@/lib/limits";
import { decodeBase64, extractDocumentText } from "@/lib/pdf";
import { getSample } from "@/lib/samples";
import { analyzeWithSarvam, isLiveMode, scoreClauseWithPrism, translateText } from "@/lib/sarvam";
import type { AnalysisReport, AnalyzeResponse } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 90;

export async function POST(request: Request) {
  const limited = rateLimit(`analyze:${clientKey(request)}`, 20, 60_000);
  if (!limited.ok) {
    return jsonError("Too many analysis requests. Please wait a moment.", 429, {
      retry_after: limited.retryAfter,
    });
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonError("Send JSON with a PDF, pasted text, or a sample_id.", 400);
  }

  const language: LanguageCode = isLanguageCode(String(payload.language || ""))
    ? (payload.language as LanguageCode)
    : "en-IN";
  const sample = getSample(typeof payload.sample_id === "string" ? payload.sample_id : "");
  const filename =
    (typeof payload.filename === "string" && payload.filename.slice(0, 180)) ||
    sample?.filename ||
    (typeof payload.text === "string" && payload.text.trim()
      ? "pasted-text.txt"
      : "document.pdf");

  try {
    let text = "";
    let pageCount: number | undefined = sample?.pages;

    if (sample) {
      text = sample.text;
    } else if (typeof payload.text === "string" && payload.text.trim()) {
      if (payload.text.length > MAX_TEXT_CHARS) {
        return jsonError("Pasted text is too long.", 413);
      }
      text = payload.text;
    } else if (typeof payload.file_base64 === "string") {
      const bytes = decodeBase64(payload.file_base64);
      if (bytes.byteLength > MAX_FILE_BYTES) {
        return jsonError("File is larger than 8 MB.", 413);
      }
      const extracted = await extractDocumentText({
        fileBytes: bytes,
        filename,
        contentType: typeof payload.content_type === "string" ? payload.content_type : undefined,
      });
      text = extracted.text;
      pageCount = extracted.pageCount;
    } else {
      return jsonError("Upload a PDF, paste text, or choose a sample document.", 400);
    }

    const local = analyzeLocally(text, filename);
    let analysis: AnalysisReport = local.analysis;
    let mode: "demo" | "live" = "demo";

    if (isLiveMode()) {
      try {
        analysis = await analyzeWithSarvam(text, language);
        mode = "live";
        const top = analysis.risky_clauses.slice(0, 3);
        const scores = [];
        for (const clause of top) {
          try {
            scores.push({
              title: clause.title,
              ...(await scoreClauseWithPrism(clause.text || clause.title)),
            });
          } catch {
            // Prism is enrichment; keep the 105B report if scoring fails.
          }
        }
        if (scores.length) {
          (analysis as AnalysisReport & { clause_scores?: unknown }).clause_scores = scores;
        }
      } catch {
        analysis = local.analysis;
        mode = "demo";
      }
    }

    let localized = localizeReport(analysis, language, local.sampleId || sample?.id);
    if (mode === "live" && language !== "en-IN") {
      try {
        localized = {
          summary: await translateText(analysis.summary, language, "en-IN"),
          warnings_for_speech: await Promise.all(
            analysis.warnings_for_speech
              .slice(0, 4)
              .map((line) => translateText(line, language, "en-IN")),
          ),
          pushback_email: {
            subject: await translateText(analysis.pushback_email.subject, language, "en-IN"),
            body: await translateText(analysis.pushback_email.body.slice(0, 900), language, "en-IN"),
          },
        };
      } catch {
        localized = localizeReport(analysis, language, local.sampleId || sample?.id);
      }
    }

    const documentId = crypto.randomUUID();
    const body: AnalyzeResponse = {
      document_id: documentId,
      status: "analyzed",
      mode,
      filename,
      language,
      sample_id: local.sampleId || sample?.id,
      page_count: pageCount,
      extracted_chars: text.length,
      excerpt: text.slice(0, 12000),
      analysis,
      localized,
    };
    return Response.json(body);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Analysis failed";
    return jsonError(message, 400);
  }
}
