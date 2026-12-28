import { PayloadTooLargeError, readLimitedJson } from "@/lib/body";
import { demoReviewer } from "@/lib/demo-suite";
import { isLanguageCode, type LanguageCode } from "@/lib/languages";
import { clientKey, jsonError, MAX_EXCERPT_CHARS, REVIEWER_MAX_BODY_BYTES } from "@/lib/limits";
import { liveSarvamAllowed, wantsDemoMode } from "@/lib/passcode";
import { enforceRequestLimits, tooManyRequests } from "@/lib/rate-limit";
import { LiveCapError } from "@/lib/sarvam";
import { runManagedReviewer } from "@/lib/sarvam-suite";
import type { AnalysisReport, ReviewerResult, SampleId } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 90;

const SAMPLE_IDS = new Set(["salary-kit", "health-renewal", "bengaluru-rent"]);

export async function POST(request: Request) {
  let payload: Record<string, unknown>;
  try {
    payload = await readLimitedJson(request, REVIEWER_MAX_BODY_BYTES);
  } catch (error) {
    if (error instanceof PayloadTooLargeError) {
      return jsonError("Payload too large", 413);
    }
    return jsonError("Send JSON with the current analysis.", 400);
  }

  const live = liveSarvamAllowed(request) && !wantsDemoMode(payload);
  const limited = await enforceRequestLimits({
    ip: clientKey(request),
    route: "reviewer",
    live,
  });
  if (!limited.ok) {
    return tooManyRequests(limited.retryAfter, "Too many reviewer requests. Please wait a moment.");
  }

  const analysis = payload.analysis as AnalysisReport | undefined;
  if (!analysis || typeof analysis !== "object") {
    return jsonError("Analyse a document before running the reviewer.", 400);
  }
  const language: LanguageCode = isLanguageCode(String(payload.language || ""))
    ? (payload.language as LanguageCode)
    : "en-IN";
  const sampleId =
    typeof payload.sample_id === "string" && SAMPLE_IDS.has(payload.sample_id)
      ? (payload.sample_id as SampleId)
      : undefined;
  const excerpt = typeof payload.excerpt === "string" ? payload.excerpt.slice(0, MAX_EXCERPT_CHARS) : "";

  if (!live) {
    return Response.json(demoReviewer(analysis, sampleId));
  }

  try {
    const result = await runManagedReviewer({ analysis, excerpt, language });
    return Response.json(result);
  } catch (error) {
    if (error instanceof LiveCapError) {
      return Response.json({
        ...demoReviewer(analysis, sampleId),
        note: "Daily live Sarvam cap reached. Showing the Demo Mode reviewer draft.",
      });
    }
    const fallback: ReviewerResult = {
      ...demoReviewer(analysis, sampleId),
      note:
        error instanceof Error
          ? `Live reviewer was unavailable, so SignSafe used the demo draft. ${error.message.slice(0, 120)}`
          : "Live reviewer was unavailable, so SignSafe used the demo draft.",
    };
    return Response.json(fallback);
  }
}
