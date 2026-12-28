import { asTrimmedString, PayloadTooLargeError, readLimitedJson } from "@/lib/body";
import { demoDubbedWarnings } from "@/lib/demo-suite";
import { isLanguageCode, LANGUAGES, type LanguageCode } from "@/lib/languages";
import {
  clientKey,
  jsonError,
  MAX_CLONE_BYTES,
  MAX_TTS_CHARS,
  STUDIO_MAX_BODY_BYTES,
} from "@/lib/limits";
import { liveSarvamAllowed, wantsDemoMode } from "@/lib/passcode";
import { decodeBase64 } from "@/lib/pdf";
import { enforceRequestLimits, tooManyRequests } from "@/lib/rate-limit";
import { LiveCapError, synthesizeSpeech } from "@/lib/sarvam";
import {
  cloneVoiceSpeech,
  createAndStartDubbingJob,
  createClonedVoice,
  mergeDubbedWarnings,
  pollDubbingExports,
} from "@/lib/sarvam-suite";
import type { AnalysisReport, SampleId, StudioResult } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 90;

const SAMPLE_IDS = new Set(["salary-kit", "health-renewal", "bengaluru-rent"]);

export async function POST(request: Request) {
  let payload: Record<string, unknown>;
  try {
    payload = await readLimitedJson(request, STUDIO_MAX_BODY_BYTES);
  } catch (error) {
    if (error instanceof PayloadTooLargeError) {
      return jsonError("Payload too large", 413);
    }
    return jsonError("Send JSON with an analysis and a studio action.", 400);
  }

  const live = liveSarvamAllowed(request) && !wantsDemoMode(payload);
  const limited = await enforceRequestLimits({
    ip: clientKey(request),
    route: "studio",
    live,
  });
  if (!limited.ok) {
    return tooManyRequests(limited.retryAfter, "Too many Content Studio requests. Please wait a moment.");
  }

  const analysis = payload.analysis as AnalysisReport | undefined;
  if (!analysis || typeof analysis !== "object") {
    return jsonError("Analyse a document before opening Content Studio.", 400);
  }
  const language: LanguageCode = isLanguageCode(String(payload.language || ""))
    ? (payload.language as LanguageCode)
    : "en-IN";
  const sampleId =
    typeof payload.sample_id === "string" && SAMPLE_IDS.has(payload.sample_id)
      ? (payload.sample_id as SampleId)
      : undefined;
  const action = payload.action === "clone" ? "clone" : "dub";
  const preview = demoDubbedWarnings(analysis, sampleId);
  const warningText =
    (typeof payload.text === "string" && payload.text.trim()) ||
    analysis.warnings_for_speech.join(" ") ||
    preview.find((item) => item.language === language)?.text ||
    "Read the fine print before you sign.";

  const demoBody = (note: string): StudioResult => ({
    mode: "demo",
    action,
    dubbed_warnings: preview,
    voice_id: null,
    audio_base64: null,
    mime_type: null,
    job_id: null,
    fallback: "speechSynthesis",
    note,
  });

  if (!live) {
    return Response.json(
      demoBody(
        "Interactive Demo Mode previews localized warnings with the browser voice. Turn off Demo Mode for live Content Studio dubbing and voice cloning.",
      ),
    );
  }

  try {
    if (action === "clone") {
      if (typeof payload.audio_base64 !== "string" || !payload.audio_base64) {
        return jsonError("Record a 10–15 second voice sample to clone.", 400);
      }
      if (payload.audio_base64.length > Math.ceil(MAX_CLONE_BYTES * 1.4)) {
        return jsonError("Voice sample is too large.", 413);
      }
      const bytes = decodeBase64(payload.audio_base64);
      if (bytes.byteLength > MAX_CLONE_BYTES) {
        return jsonError("Voice sample is too large.", 413);
      }
      const created = await createClonedVoice({
        bytes,
        filename: asTrimmedString(payload.filename, 80) || "voice-sample.webm",
        contentType: asTrimmedString(payload.content_type, 80) || "audio/webm",
        language,
        name: `signsafe-${Date.now()}`,
      });
      const audio = await cloneVoiceSpeech({
        voiceId: created.voice_id,
        text: warningText.slice(0, MAX_TTS_CHARS),
        language,
      });
      const body: StudioResult = {
        mode: "live",
        action: "clone",
        dubbed_warnings: preview,
        voice_id: created.voice_id,
        audio_base64: audio,
        mime_type: "audio/wav",
        job_id: null,
        fallback: null,
        note: "Personal voice warning ready. Play it before you sign.",
      };
      return Response.json(body);
    }

    const synthesized = await synthesizeSpeech({
      text: warningText.slice(0, 500),
      language: "en-IN",
      persona: "calm-chief",
    });
    const source = synthesized.clips[0];
    if (!source) throw new Error("Could not prepare source audio for dubbing.");
    const wav = Uint8Array.from(Buffer.from(source, "base64"));
    const job = await createAndStartDubbingJob({
      audio: wav,
      contentType: "audio/wav",
      sourceLanguage: "en-IN",
      targetLanguages: LANGUAGES.map((item) => item.code),
      jobName: `signsafe-warning-${sampleId || "document"}`,
    });
    const polled = await pollDubbingExports(job.job_id);
    const dubbed = mergeDubbedWarnings(preview, polled.dubbed);
    const body: StudioResult = {
      mode: "live",
      action: "dub",
      dubbed_warnings: dubbed,
      voice_id: null,
      audio_base64: null,
      mime_type: dubbed.some((item) => item.audio_url) ? "audio/wav" : null,
      job_id: job.job_id,
      fallback: dubbed.some((item) => item.audio_url) ? null : "speechSynthesis",
      note:
        polled.status === "completed" || polled.dubbed.length
          ? "Localized dubbed warnings are ready for the languages that finished exporting."
          : `Dubbing job ${job.job_id} is ${polled.status}. Preview the localized text with the browser voice while exports finish.`,
    };
    return Response.json(body);
  } catch (error) {
    if (error instanceof LiveCapError) {
      return Response.json(
        demoBody("Daily live Sarvam cap reached. Showing the Demo Mode Content Studio preview."),
      );
    }
    return Response.json(
      demoBody(
        error instanceof Error
          ? `Live Content Studio was unavailable, so Demo Mode preview is shown. ${error.message.slice(0, 140)}`
          : "Live Content Studio was unavailable, so Demo Mode preview is shown.",
      ),
    );
  }
}
