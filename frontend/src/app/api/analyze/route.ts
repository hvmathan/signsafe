import { analyzeLocally } from "@/lib/analyze-local";
import { asTrimmedString, PayloadTooLargeError, readLimitedJson } from "@/lib/body";
import { localizeReport } from "@/lib/demo-i18n";
import { isLanguageCode, type LanguageCode } from "@/lib/languages";
import {
  ANALYZE_MAX_BODY_BYTES,
  clientKey,
  jsonError,
  MAX_FILE_BYTES,
  MAX_FILENAME_CHARS,
  MAX_TEXT_CHARS,
} from "@/lib/limits";
import { liveSarvamAllowed } from "@/lib/passcode";
import { decodeBase64, extractDocumentText } from "@/lib/pdf";
import { enforceRequestLimits, tooManyRequests } from "@/lib/rate-limit";
import { getSample } from "@/lib/samples";
import { analyzeWithSarvam, LiveCapError, scoreClauseWithPrism, translateText } from "@/lib/sarvam";
import type { AnalysisReport, AnalyzeResponse } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 90;

const SAMPLE_IDS = new Set(["salary-kit", "health-renewal", "bengaluru-rent"]);

export async function POST(request: Request) {
  const live = liveSarvamAllowed(request);
  const limited = await enforceRequestLimits({
    ip: clientKey(request),
    route: "analyze",
    live,
  });
  if (!limited.ok) {
    return tooManyRequests(limited.retryAfter, "Too many analysis requests. Please wait a moment.");
  }

  let payload: Record<string, unknown>;
  try {
    payload = await readLimitedJson(request, ANALYZE_MAX_BODY_BYTES);
  } catch (error) {
    if (error instanceof PayloadTooLargeError) {
      return jsonError("Payload too large", 413);
    }
    return jsonError("Send JSON with a PDF, pasted text, or a sample_id.", 400);
  }

  const language: LanguageCode = isLanguageCode(String(payload.language || ""))
    ? (payload.language as LanguageCode)
    : "en-IN";
  const sampleId = asTrimmedString(payload.sample_id, 40);
  const sample = sampleId && SAMPLE_IDS.has(sampleId) ? getSample(sampleId) : undefined;
  const filename =
    asTrimmedString(payload.filename, MAX_FILENAME_CHARS) ||
    sample?.filename ||
    (typeof payload.text === "string" && payload.text.trim() ? "pasted-text.txt" : "document.pdf");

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
      if (payload.file_base64.length > Math.ceil(MAX_FILE_BYTES * 1.4)) {
        return jsonError("File is larger than 8 MB.", 413);
      }
      const bytes = decodeBase64(payload.file_base64);
      if (bytes.byteLength > MAX_FILE_BYTES) {
        return jsonError("File is larger than 8 MB.", 413);
      }
      const extracted = await extractDocumentText({
        fileBytes: bytes,
        filename,
        contentType: asTrimmedString(payload.content_type, 80),
      });
      text = extracted.text;
      pageCount = extracted.pageCount;
    } else {
      return jsonError("Upload a PDF, paste text, or choose a sample document.", 400);
    }

    const local = analyzeLocally(text, filename);
    let analysis: AnalysisReport = local.analysis;
    let mode: "demo" | "live" = "demo";

    if (live) {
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
          } catch (error) {
            if (error instanceof LiveCapError) throw error;
          }
        }
        if (scores.length) {
          (analysis as AnalysisReport & { clause_scores?: unknown }).clause_scores = scores;
        }
      } catch (error) {
        if (error instanceof LiveCapError) {
          return tooManyRequests(error.retryAfter, "Daily live Sarvam cap reached.");
        }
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
      } catch (error) {
        if (error instanceof LiveCapError) {
          return tooManyRequests(error.retryAfter, "Daily live Sarvam cap reached.");
        }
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
      excerpt: text.slice(0, 4000),
      analysis,
      localized,
    };
    return Response.json(body);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Analysis failed";
    return jsonError(message, 400);
  }
}
