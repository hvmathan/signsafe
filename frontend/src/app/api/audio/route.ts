import { PayloadTooLargeError, readLimitedJson } from "@/lib/body";
import { chunkTextForTts } from "@/lib/chunk";
import { localizeReport } from "@/lib/demo-i18n";
import { getLanguage, isLanguageCode, type LanguageCode } from "@/lib/languages";
import { AUDIO_MAX_BODY_BYTES, clientKey, jsonError, MAX_TTS_CHARS } from "@/lib/limits";
import { liveSarvamAllowed, wantsDemoMode } from "@/lib/passcode";
import { applyPersona, getPersona } from "@/lib/personas";
import { enforceRequestLimits, tooManyRequests } from "@/lib/rate-limit";
import { LiveCapError, synthesizeSpeech, translateText } from "@/lib/sarvam";
import type { AnalysisReport, AudioResponse, PersonaId, SampleId } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 90;

const PERSONAS: PersonaId[] = ["strict-parent", "calm-chief", "hype-commentator"];
const SAMPLE_IDS = new Set(["salary-kit", "health-renewal", "bengaluru-rent"]);

export async function POST(request: Request) {
  let payload: Record<string, unknown>;
  try {
    payload = await readLimitedJson(request, AUDIO_MAX_BODY_BYTES);
  } catch (error) {
    if (error instanceof PayloadTooLargeError) {
      return jsonError("Payload too large", 413);
    }
    return jsonError("Send JSON with warning text or an analysis report.", 400);
  }

  const live = liveSarvamAllowed(request) && !wantsDemoMode(payload);
  const limited = await enforceRequestLimits({
    ip: clientKey(request),
    route: "audio",
    live,
  });
  if (!limited.ok) {
    return tooManyRequests(limited.retryAfter, "Too many audio requests. Please wait a moment.");
  }

  const language: LanguageCode = isLanguageCode(String(payload.language || ""))
    ? (payload.language as LanguageCode)
    : "hi-IN";
  const persona: PersonaId = PERSONAS.includes(payload.persona as PersonaId)
    ? (payload.persona as PersonaId)
    : "calm-chief";
  const analysis = payload.analysis as AnalysisReport | undefined;
  const sampleId =
    typeof payload.sample_id === "string" && SAMPLE_IDS.has(payload.sample_id)
      ? (payload.sample_id as SampleId)
      : undefined;

  let text = typeof payload.text === "string" ? payload.text.trim().slice(0, MAX_TTS_CHARS) : "";
  if (!text && analysis && typeof analysis === "object") {
    const localized = localizeReport(analysis, language, sampleId);
    text = localized.warnings_for_speech.join(" ");
  }
  if (!text) return jsonError("Provide warning text to speak.", 400);
  text = applyPersona(text.slice(0, MAX_TTS_CHARS), persona, language);

  const languageInfo = getLanguage(language);
  const spokenLanguage = languageInfo.tts ? language : languageInfo.speechFallback;
  const chunks = chunkTextForTts(text);

  const demoBody = (note: string): AudioResponse => ({
    mode: "demo",
    language,
    spoken_language: spokenLanguage,
    persona,
    text,
    chunks,
    audio_base64: null,
    audio_clips: [],
    mime_type: null,
    fallback: "speechSynthesis",
    note,
  });

  if (!live) {
    return Response.json(
      demoBody("Interactive Demo Mode uses the browser voice. Live Sarvam speech runs when Demo Mode is off."),
    );
  }

  try {
    let spoken = text;
    if (language !== "en-IN") {
      try {
        spoken = await translateText(text, language, "auto");
        spoken = applyPersona(spoken, persona, language);
      } catch (error) {
        if (error instanceof LiveCapError) throw error;
        spoken = text;
      }
    }
    const synthesized = await synthesizeSpeech({
      text: spoken,
      language,
      persona,
    });
    const body: AudioResponse = {
      mode: "live",
      language,
      spoken_language: synthesized.spokenLanguage,
      persona: getPersona(persona).id,
      text: spoken,
      chunks: chunkTextForTts(spoken),
      audio_base64: synthesized.clips[0] || null,
      audio_clips: synthesized.clips,
      mime_type: "audio/wav",
      fallback: null,
      note: synthesized.note,
    };
    return Response.json(body);
  } catch (error) {
    if (error instanceof LiveCapError) {
      return Response.json(
        demoBody("Daily live Sarvam cap reached. Using the browser voice in Demo Mode."),
      );
    }
    return Response.json(
      demoBody(
        error instanceof Error
          ? `Live speech was unavailable, so the browser voice is used. ${error.message.slice(0, 120)}`
          : "Live speech was unavailable, so the browser voice is used.",
      ),
    );
  }
}
