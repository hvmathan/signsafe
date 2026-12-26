import { demoAnswerQuestion } from "@/lib/demo-i18n";
import { isLanguageCode, type LanguageCode } from "@/lib/languages";
import {
  clientKey,
  jsonError,
  MAX_AUDIO_BYTES,
  MAX_QUESTION_CHARS,
  rateLimit,
} from "@/lib/limits";
import { decodeBase64 } from "@/lib/pdf";
import {
  answerWithSarvam,
  isLiveMode,
  synthesizeSpeech,
  transcribeAudio,
  translateText,
} from "@/lib/sarvam";
import type { AnalysisReport, PersonaId, QaResponse, SampleId } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 90;

export async function POST(request: Request) {
  const limited = rateLimit(`qa:${clientKey(request)}`, 30, 60_000);
  if (!limited.ok) {
    return jsonError("Too many questions. Please wait a moment.", 429, {
      retry_after: limited.retryAfter,
    });
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonError("Send JSON with a question and the current analysis.", 400);
  }

  const analysis = payload.analysis as AnalysisReport | undefined;
  if (!analysis || typeof analysis !== "object") {
    return jsonError("Analyse a document before asking a follow-up question.", 400);
  }

  const language: LanguageCode = isLanguageCode(String(payload.language || ""))
    ? (payload.language as LanguageCode)
    : "en-IN";
  const documentId =
    typeof payload.document_id === "string" ? payload.document_id.slice(0, 80) : "local";
  const excerpt = typeof payload.excerpt === "string" ? payload.excerpt.slice(0, 20000) : "";
  const sampleId =
    payload.sample_id === "salary-kit" ||
    payload.sample_id === "health-renewal" ||
    payload.sample_id === "bengaluru-rent"
      ? (payload.sample_id as SampleId)
      : undefined;
  const persona: PersonaId =
    payload.persona === "strict-parent" || payload.persona === "hype-commentator"
      ? payload.persona
      : "calm-chief";

  try {
    let transcript = typeof payload.question === "string" ? payload.question.trim() : "";
    if (transcript.length > MAX_QUESTION_CHARS) {
      return jsonError("Question is too long.", 413);
    }

    if (!transcript && typeof payload.audio_base64 === "string") {
      const bytes = decodeBase64(payload.audio_base64);
      if (bytes.byteLength > MAX_AUDIO_BYTES) {
        return jsonError("Audio clip is too large.", 413);
      }
      if (!isLiveMode()) {
        return jsonError(
          "Demo Mode needs a text question or browser speech recognition. Type the question or use the mic in a browser that supports speech recognition.",
          400,
        );
      }
      transcript = await transcribeAudio({
        bytes,
        filename: typeof payload.filename === "string" ? payload.filename : "question.webm",
        contentType:
          typeof payload.content_type === "string" ? payload.content_type : "audio/webm",
        language,
      });
    }

    if (!transcript) {
      return jsonError("Type a question or record a short voice question.", 400);
    }

    let answer: string;
    let citations: string[] = analysis.risky_clauses?.slice(0, 3).map((clause) => clause.citation) || [];
    let mode: "demo" | "live" = "demo";

    if (isLiveMode()) {
      try {
        answer = await answerWithSarvam({ question: transcript, analysis, excerpt, language });
        mode = "live";
      } catch {
        const demo = demoAnswerQuestion(transcript, analysis, language, sampleId);
        answer = demo.answer;
        citations = demo.citations;
      }
    } else {
      const demo = demoAnswerQuestion(transcript, analysis, language, sampleId);
      answer = demo.answer;
      citations = demo.citations;
    }

    let spoken = answer;
    if (mode === "live" && language !== "en-IN") {
      try {
        spoken = await translateText(answer, language, "auto");
      } catch {
        spoken = answer;
      }
    }

    let audioBase64: string | null = null;
    if (mode === "live" && payload.speak_answer !== false) {
      try {
        const synthesized = await synthesizeSpeech({
          text: spoken.slice(0, 1200),
          language,
          persona,
        });
        audioBase64 = synthesized.clips[0] || null;
      } catch {
        audioBase64 = null;
      }
    }

    const body: QaResponse = {
      mode,
      document_id: documentId,
      transcript,
      answer,
      spoken_answer: spoken,
      citations,
      audio_base64: audioBase64,
      fallback: audioBase64 ? null : "speechSynthesis",
    };
    return Response.json(body);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Question failed";
    return jsonError(message, 400);
  }
}
