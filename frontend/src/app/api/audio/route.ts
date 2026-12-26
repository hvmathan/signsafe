import { chunkTextForTts } from "@/lib/chunk";
import { localizeReport } from "@/lib/demo-i18n";
import { getLanguage, isLanguageCode, type LanguageCode } from "@/lib/languages";
import { clientKey, jsonError, MAX_TTS_CHARS, rateLimit } from "@/lib/limits";
import { applyPersona, getPersona } from "@/lib/personas";
import { isLiveMode, synthesizeSpeech, translateText } from "@/lib/sarvam";
import type { AnalysisReport, AudioResponse, PersonaId, SampleId } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 90;

const PERSONAS: PersonaId[] = ["strict-parent", "calm-chief", "hype-commentator"];

export async function POST(request: Request) {
  const limited = rateLimit(`audio:${clientKey(request)}`, 30, 60_000);
  if (!limited.ok) {
    return jsonError("Too many audio requests. Please wait a moment.", 429, {
      retry_after: limited.retryAfter,
    });
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonError("Send JSON with warning text or an analysis report.", 400);
  }

  const language: LanguageCode = isLanguageCode(String(payload.language || ""))
    ? (payload.language as LanguageCode)
    : "hi-IN";
  const persona: PersonaId = PERSONAS.includes(payload.persona as PersonaId)
    ? (payload.persona as PersonaId)
    : "calm-chief";
  const analysis = payload.analysis as AnalysisReport | undefined;
  const sampleId = payload.sample_id as SampleId | undefined;

  let text = typeof payload.text === "string" ? payload.text.trim() : "";
  if (!text && analysis) {
    const localized = localizeReport(analysis, language, sampleId);
    text = localized.warnings_for_speech.join(" ");
  }
  if (!text) return jsonError("Provide warning text to speak.", 400);
  text = applyPersona(text.slice(0, MAX_TTS_CHARS), persona, language);

  const languageInfo = getLanguage(language);
  const spokenLanguage = languageInfo.tts ? language : languageInfo.speechFallback;
  const chunks = chunkTextForTts(text);

  if (!isLiveMode()) {
    const body: AudioResponse = {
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
      note: languageInfo.tts
        ? "Interactive Demo Mode uses the browser voice. Add SARVAM_API_KEY for Sarvam speech."
        : "Assamese speech is not available on Sarvam TTS. Demo playback uses a Hindi fallback voice.",
    };
    return Response.json(body);
  }

  try {
    let spoken = text;
    if (language !== "en-IN") {
      try {
        spoken = await translateText(text, language, "auto");
        spoken = applyPersona(spoken, persona, language);
      } catch {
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
    const body: AudioResponse = {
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
      note:
        error instanceof Error
          ? `Live speech was unavailable, so the browser voice is used. ${error.message.slice(0, 120)}`
          : "Live speech was unavailable, so the browser voice is used.",
    };
    return Response.json(body);
  }
}
