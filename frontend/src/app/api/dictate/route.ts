import { asTrimmedString, PayloadTooLargeError, readLimitedJson } from "@/lib/body";
import { demoDictateComparison } from "@/lib/demo-suite";
import { isLanguageCode, type LanguageCode } from "@/lib/languages";
import {
  clientKey,
  DICTATE_MAX_BODY_BYTES,
  jsonError,
  MAX_DICTATE_BYTES,
  MAX_PROMISE_CHARS,
} from "@/lib/limits";
import { liveSarvamAllowed, wantsDemoMode } from "@/lib/passcode";
import { decodeBase64 } from "@/lib/pdf";
import { enforceRequestLimits, tooManyRequests } from "@/lib/rate-limit";
import { LiveCapError } from "@/lib/sarvam";
import { dictateAndCompare } from "@/lib/sarvam-suite";
import type { AnalysisReport, DictateComparison, SampleId } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 90;

const SAMPLE_IDS = new Set(["salary-kit", "health-renewal", "bengaluru-rent"]);

export async function POST(request: Request) {
  let payload: Record<string, unknown>;
  try {
    payload = await readLimitedJson(request, DICTATE_MAX_BODY_BYTES);
  } catch (error) {
    if (error instanceof PayloadTooLargeError) {
      return jsonError("Payload too large", 413);
    }
    return jsonError("Send JSON with the analysis and a voice note or sample promise.", 400);
  }

  const live = liveSarvamAllowed(request) && !wantsDemoMode(payload);
  const limited = await enforceRequestLimits({
    ip: clientKey(request),
    route: "dictate",
    live,
  });
  if (!limited.ok) {
    return tooManyRequests(limited.retryAfter, "Too many Dictate requests. Please wait a moment.");
  }

  const analysis = payload.analysis as AnalysisReport | undefined;
  if (!analysis || typeof analysis !== "object") {
    return jsonError("Analyse a document before checking verbal promises.", 400);
  }

  const language: LanguageCode = isLanguageCode(String(payload.language || ""))
    ? (payload.language as LanguageCode)
    : "en-IN";
  const sampleId =
    typeof payload.sample_id === "string" && SAMPLE_IDS.has(payload.sample_id)
      ? (payload.sample_id as SampleId)
      : undefined;
  const spoken = typeof payload.spoken_text === "string" ? payload.spoken_text.trim().slice(0, MAX_PROMISE_CHARS) : "";
  const useSample = payload.use_sample === true;

  try {
    if (!live) {
      if (!useSample && !spoken && !sampleId) {
        return jsonError("Use a sample voice note or paste what was promised.", 400);
      }
      const demo = demoDictateComparison(analysis, sampleId, useSample ? undefined : spoken || undefined);
      return Response.json(demo);
    }

    let bytes: Uint8Array | undefined;
    if (typeof payload.audio_base64 === "string" && payload.audio_base64) {
      if (payload.audio_base64.length > Math.ceil(MAX_DICTATE_BYTES * 1.4)) {
        return jsonError("Voice note is too large.", 413);
      }
      bytes = decodeBase64(payload.audio_base64);
      if (bytes.byteLength > MAX_DICTATE_BYTES) {
        return jsonError("Voice note is too large.", 413);
      }
    }

    if (!bytes && !spoken && !useSample) {
      return jsonError("Record a voice note, paste the spoken promise, or use the sample.", 400);
    }

    try {
      const result = await dictateAndCompare({
        bytes,
        filename: asTrimmedString(payload.filename, 80) || "promise.webm",
        contentType: asTrimmedString(payload.content_type, 80) || "audio/webm",
        spokenText: spoken || (useSample && sampleId ? demoDictateComparison(analysis, sampleId).finished_text : ""),
        language,
        analysis,
      });
      return Response.json(result);
    } catch (error) {
      if (error instanceof LiveCapError) {
        const fallback: DictateComparison = {
          ...demoDictateComparison(analysis, sampleId, spoken || undefined),
          note: "Daily live Sarvam cap reached. Showing the Demo Mode promise check.",
        };
        return Response.json(fallback);
      }
      const fallback: DictateComparison = {
        ...demoDictateComparison(analysis, sampleId, spoken || undefined),
        note:
          error instanceof Error
            ? `Live Dictate was unavailable, so SignSafe used the local comparison. ${error.message.slice(0, 120)}`
            : "Live Dictate was unavailable, so SignSafe used the local comparison.",
      };
      return Response.json(fallback);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Dictate comparison failed";
    return jsonError(message, 400);
  }
}
