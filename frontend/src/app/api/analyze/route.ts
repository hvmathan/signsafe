import { analyzeLocally } from "@/lib/analyze-local";
import { asTrimmedString, PayloadTooLargeError, readLimitedJson } from "@/lib/body";
import { localizeReport } from "@/lib/demo-i18n";
import { demoSecondOpinion } from "@/lib/demo-suite";
import { isLanguageCode, type LanguageCode } from "@/lib/languages";
import {
  ANALYZE_MAX_BODY_BYTES,
  clientKey,
  jsonError,
  MAX_FILE_BYTES,
  MAX_FILENAME_CHARS,
  MAX_TEXT_CHARS,
} from "@/lib/limits";
import { liveSarvamAllowed, wantsDemoMode } from "@/lib/passcode";
import { decodeBase64, extractDocumentText } from "@/lib/pdf";
import { enforceRequestLimits, tooManyRequests } from "@/lib/rate-limit";
import { getSample } from "@/lib/samples";
import { analyzeWithSarvam, LiveCapError, scoreClauseWithPrism, translateText } from "@/lib/sarvam";
import { parsePdfWithDocumentAi, secondOpinionAudit } from "@/lib/sarvam-suite";
import { buildPipeline } from "@/lib/pipeline";
import type { AnalysisReport, AnalyzeResponse, ParseEngine } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 120;

const SAMPLE_IDS = new Set(["salary-kit", "health-renewal", "bengaluru-rent"]);

export async function POST(request: Request) {
  const startedAt = Date.now();
  let payload: Record<string, unknown>;
  try {
    payload = await readLimitedJson(request, ANALYZE_MAX_BODY_BYTES);
  } catch (error) {
    if (error instanceof PayloadTooLargeError) {
      return jsonError("Payload too large", 413);
    }
    return jsonError("Send JSON with a PDF, pasted text, or a sample_id.", 400);
  }

  let live = liveSarvamAllowed(request) && !wantsDemoMode(payload);
  let notice: string | undefined;
  const demoLimited = await enforceRequestLimits({
    ip: clientKey(request),
    route: "analyze",
    live: false,
  });
  if (!demoLimited.ok) {
    return tooManyRequests(demoLimited.retryAfter, "Too many analysis requests. Please wait a moment.");
  }
  if (live) {
    const liveLimited = await enforceRequestLimits({
      ip: clientKey(request),
      route: "analyze",
      live: true,
    });
    if (!liveLimited.ok) {
      live = false;
      notice = "Live scan limit reached for this hour (5 live scans per IP). Showing Demo Mode.";
    }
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
    let parseEngine: ParseEngine = sample ? "sample" : "text";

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
      const looksPdf =
        (asTrimmedString(payload.content_type, 80) || "").toLowerCase().includes("pdf") ||
        filename.toLowerCase().endsWith(".pdf") ||
        (bytes[0] === 0x25 && bytes[1] === 0x50);

      if (live && looksPdf) {
        try {
          const parsed = await parsePdfWithDocumentAi({
            fileBytes: bytes,
            filename,
            language,
          });
          text = parsed.text.slice(0, MAX_TEXT_CHARS);
          pageCount = parsed.pageCount;
          parseEngine = "document-ai";
        } catch (error) {
          if (error instanceof LiveCapError) {
            live = false;
            notice = "Daily live Sarvam cap reached. Showing Demo Mode for this scan.";
          }
          const extracted = await extractDocumentText({
            fileBytes: bytes,
            filename,
            contentType: asTrimmedString(payload.content_type, 80),
          });
          text = extracted.text;
          pageCount = extracted.pageCount;
          parseEngine = extracted.parseEngine;
        }
      } else {
        const extracted = await extractDocumentText({
          fileBytes: bytes,
          filename,
          contentType: asTrimmedString(payload.content_type, 80),
        });
        text = extracted.text;
        pageCount = extracted.pageCount;
        parseEngine = extracted.parseEngine;
      }
    } else {
      return jsonError("Upload a PDF, paste text, or choose a sample document.", 400);
    }

    const local = analyzeLocally(text, filename);
    let analysis: AnalysisReport = local.analysis;
    let mode: "demo" | "live" = "demo";
    let secondOpinion = demoSecondOpinion(analysis, local.sampleId || sample?.id);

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
        try {
          secondOpinion = await secondOpinionAudit(text, analysis);
        } catch (error) {
          if (error instanceof LiveCapError) throw error;
          secondOpinion = demoSecondOpinion(analysis, local.sampleId || sample?.id);
        }
      } catch (error) {
        if (error instanceof LiveCapError) {
          notice = "Daily live Sarvam cap reached. Showing Demo Mode for this scan.";
        } else {
          notice = "Live Sarvam analysis was unavailable, so SignSafe showed the Demo Mode report.";
        }
        analysis = local.analysis;
        mode = "demo";
        secondOpinion = demoSecondOpinion(analysis, local.sampleId || sample?.id);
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
          notice = "Daily live Sarvam cap reached. Warnings stayed in the local language pack.";
        }
        localized = localizeReport(analysis, language, local.sampleId || sample?.id);
      }
    }

    const documentId = crypto.randomUUID();
    const elapsed = Math.max(1, Date.now() - startedAt);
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
      document_text: text.slice(0, 20000),
      parse_engine: parseEngine,
      analysis,
      second_opinion: secondOpinion,
      pipeline: buildPipeline({
        mode,
        parseEngine,
        language,
        elapsed,
        live: mode === "live",
      }),
      notice,
      localized,
    };
    return Response.json(body);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Analysis failed";
    return jsonError(message, 400);
  }
}
