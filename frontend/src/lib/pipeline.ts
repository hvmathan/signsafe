import type { LanguageCode } from "./languages";
import type { Mode, ParseEngine, PipelineStage } from "./types";

export function buildPipeline(input: {
  mode: Mode;
  parseEngine: ParseEngine;
  language: LanguageCode;
  elapsed: number;
  live: boolean;
}): PipelineStage[] {
  const demo = input.mode !== "live";
  const parseMs = Math.max(1, Math.round(input.elapsed * 0.18));
  const analysisMs = Math.max(1, Math.round(input.elapsed * 0.34));
  const prismMs = Math.max(1, Math.round(input.elapsed * 0.12));
  const opinionMs = Math.max(1, input.elapsed - parseMs - analysisMs - prismMs);

  return [
    {
      id: "document-ai",
      name: "Document AI / OCR",
      product: "Sarvam Vision",
      mode: input.parseEngine === "document-ai" ? "live" : demo ? "demo" : "skipped",
      latency_ms: parseMs,
      detail:
        input.parseEngine === "document-ai"
          ? "Live Document AI parse with sarvam-vision-v1."
          : input.parseEngine === "unpdf"
            ? "Local PDF text extraction with unpdf fallback."
            : "Sample or pasted text loaded without a remote OCR call.",
    },
    {
      id: "sarvam-105b",
      name: "Legal risk analysis",
      product: "Sarvam 105B",
      mode: input.mode,
      latency_ms: analysisMs,
      detail: demo
        ? "Demo clause extraction and risk verdict from the built-in report."
        : "Live Sarvam 105B structured risk analysis after passcode unlock, with rate limits and a daily cap.",
    },
    {
      id: "prism",
      name: "Clause risk scoring",
      product: "Sarvam Prism",
      mode: input.live && input.mode === "live" ? "live" : "demo",
      latency_ms: prismMs,
      detail:
        input.mode === "live"
          ? "Live Prism scoring on the highest-risk clauses."
          : "Demo severity labels from the sample risk report.",
    },
    {
      id: "token-factory",
      name: "Second-opinion audit",
      product: "Token Factory",
      mode: input.mode,
      latency_ms: opinionMs,
      detail: "Compares the primary risk read with an open-weight second opinion.",
    },
    {
      id: "dictate",
      name: "Promise vs contract",
      product: "Sarvam Dictate",
      mode: "demo",
      latency_ms: 0,
      detail: "Runs when the user records or loads a verbal promise.",
    },
    {
      id: "translate",
      name: "Localized warnings",
      product: "Mayura / Sarvam Translate",
      mode: input.language === "en-IN" ? "skipped" : input.mode,
      latency_ms: 0,
      detail:
        input.language === "en-IN"
          ? "English warnings do not need translation."
          : "Warnings and pushback are localized for the selected language.",
    },
    {
      id: "tts",
      name: "Audio warning",
      product: "Sarvam TTS",
      mode: "demo",
      latency_ms: 0,
      detail: "Spoken when the user plays the warning. Demo Mode uses the browser voice.",
    },
    {
      id: "studio",
      name: "Content Studio dubbing",
      product: "Content Studio",
      mode: "demo",
      latency_ms: 0,
      detail: "Localized warning previews across 10 Indian languages and English.",
    },
    {
      id: "agents",
      name: "Pushback kit",
      product: "Managed Agents",
      mode: "demo",
      latency_ms: 0,
      detail: "Reviewer steps and a ready-to-copy pushback draft.",
    },
  ];
}
