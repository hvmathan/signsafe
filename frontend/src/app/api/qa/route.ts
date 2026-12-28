import { asTrimmedString, PayloadTooLargeError, readLimitedJson } from "@/lib/body";
import { demoAnswerQuestion } from "@/lib/demo-i18n";
import { isLanguageCode, type LanguageCode } from "@/lib/languages";
import {
  clientKey,
  jsonError,
  MAX_AUDIO_BYTES,
  MAX_EXCERPT_CHARS,
  MAX_QUESTION_CHARS,
  QA_MAX_BODY_BYTES,
} from "@/lib/limits";
import { liveSarvamAllowed, wantsDemoMode } from "@/lib/passcode";
import { decodeBase64 } from "@/lib/pdf";
import { enforceRequestLimits, tooManyRequests } from "@/lib/rate-limit";
import {
  answerWithSarvam,
  LiveCapError,
  synthesizeSpeech,
  transcribeAudio,
  translateText,
} from "@/lib/sarvam";
import { dictateClip } from "@/lib/sarvam-suite";
import type { AnalysisReport, PersonaId, QaResponse, SampleId } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 90;

const SAMPLE_IDS = new Set(["salary-kit", "health-renewal", "bengaluru-rent"]);

export async function POST(request: Request) {
  let payload: Record<string, unknown>;
  try {
    payload = await readLimitedJson(request, QA_MAX_BODY_BYTES);
  } catch (error) {
    if (error instanceof PayloadTooLargeError) {
      return jsonError("Payload too large", 413);
    }
    return jsonError("Send JSON with a question and the current analysis.", 400);
  }

  const live = liveSarvamAllowed(request) && !wantsDemoMode(payload);
  const limited = await enforceRequestLimits({
    ip: clientKey(request),
    route: "qa",
    live,
  });
  if (!limited.ok) {
    return tooManyRequests(limited.retryAfter, "Too many questions. Please wait a moment.");
  }

  const analysis = payload.analysis as AnalysisReport | undefined;
  if (!analysis || typeof analysis !== "object") {
    return jsonError("Analyse a document before asking a follow-up question.", 400);
  }

  const language: LanguageCode = isLanguageCode(String(payload.language || ""))
    ? (payload.language as LanguageCode)
    : "en-IN";
  const documentId = asTrimmedString(payload.document_id, 80) || "local";
  const excerpt = typeof payload.excerpt === "string" ? payload.excerpt.slice(0, MAX_EXCERPT_CHARS) : "";
  const sampleId =
    typeof payload.sample_id === "string" && SAMPLE_IDS.has(payload.sample_id)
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
      if (payload.audio_base64.length > Math.ceil(MAX_AUDIO_BYTES * 1.4)) {
        return jsonError("Audio clip is too large.", 413);
      }
      const bytes = decodeBase64(payload.audio_base64);
      if (bytes.byteLength > MAX_AUDIO_BYTES) {
        return jsonError("Audio clip is too large.", 413);
      }
      if (!live) {
        return jsonError(
          "Demo Mode needs a text question or browser speech recognition. Type the question or use the mic in a browser that supports speech recognition.",
          400,
        );
      }
      try {
        const dictated = await dictateClip({
          bytes,
          filename: asTrimmedString(payload.filename, 80) || "question.webm",
          contentType: asTrimmedString(payload.content_type, 80) || "audio/webm",
          language,
        });
        transcript = dictated.text || dictated.transcript;
      } catch (error) {
        if (error instanceof LiveCapError) throw error;
        transcript = await transcribeAudio({
          bytes,
          filename: asTrimmedString(payload.filename, 80) || "question.webm",
          contentType: asTrimmedString(payload.content_type, 80) || "audio/webm",
          language,
        });
      }
    }

    if (!transcript) {
      return jsonError("Type a question or record a short voice question.", 400);
    }

    let answer: string;
    let citations: string[] = analysis.risky_clauses?.slice(0, 3).map((clause) => clause.citation) || [];
    let mode: "demo" | "live" = "demo";

    if (live) {
      try {
        answer = await answerWithSarvam({ question: transcript, analysis, excerpt, language });
        mode = "live";
      } catch (error) {
        if (error instanceof LiveCapError) {
          const demo = demoAnswerQuestion(transcript, analysis, language, sampleId);
          return Response.json({
            mode: "demo",
            document_id: documentId,
            transcript,
            answer: demo.answer,
            spoken_answer: demo.answer,
            citations: demo.citations,
            audio_base64: null,
            fallback: "speechSynthesis",
            note: "Daily live Sarvam cap reached. Showing a Demo Mode answer.",
          });
        }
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
      } catch (error) {
        if (error instanceof LiveCapError) {
          spoken = answer;
        } else {
          spoken = answer;
        }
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
      } catch (error) {
        if (error instanceof LiveCapError) {
          audioBase64 = null;
        } else {
          audioBase64 = null;
        }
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
    if (error instanceof LiveCapError) {
      return jsonError("Daily live Sarvam cap reached. Switch to Demo Mode and try again.", 429);
    }
    const message = error instanceof Error ? error.message : "Question failed";
    return jsonError(message, 400);
  }
}
