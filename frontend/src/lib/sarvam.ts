import { getLanguage, type LanguageCode } from "./languages";
import { chunkTextForTts, TTS_TIMEOUT_MS } from "./chunk";
import type { AnalysisReport, PersonaId } from "./types";
import { getPersona } from "./personas";
import { consumeLiveDailyCall } from "./rate-limit";

export class LiveCapError extends Error {
  retryAfter: number;
  constructor(retryAfter: number) {
    super("Daily live Sarvam cap reached");
    this.retryAfter = retryAfter;
  }
}

async function assertLiveBudget() {
  const budget = await consumeLiveDailyCall();
  if (!budget.ok) throw new LiveCapError(budget.retryAfter);
}

const BASE_URL = (process.env.SARVAM_API_BASE_URL || "https://api.sarvam.ai").replace(/\/$/, "");

export function isLiveMode(): boolean {
  return Boolean(process.env.SARVAM_API_KEY && process.env.SIGNSAFE_LIVE_PASSCODE);
}

export function ttsModel(): string {
  return process.env.SARVAM_TTS_MODEL || "bulbul:v3";
}

function apiKey(): string {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new Error("SARVAM_API_KEY is not set");
  return key;
}

function headers(json = true): HeadersInit {
  const key = apiKey();
  return {
    "api-subscription-key": key,
    Authorization: `Bearer ${key}`,
    ...(json ? { "Content-Type": "application/json" } : {}),
  };
}

async function postJson<T>(path: string, payload: unknown, timeoutMs = 60_000): Promise<T> {
  await assertLiveBudget();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${BASE_URL}${path}`, {
      method: "POST",
      headers: headers(true),
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`Sarvam ${path} failed (${response.status}): ${detail.slice(0, 240)}`);
    }
    return (await response.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export async function chatCompletion(
  messages: { role: string; content: string }[],
  maxTokens = 4096,
): Promise<string> {
  const data = await postJson<{
    choices?: { message?: { content?: string } }[];
  }>(
    "/v1/chat/completions",
    {
      model: process.env.SARVAM_CHAT_MODEL || "sarvam-105b",
      messages,
      temperature: 0.1,
      max_tokens: maxTokens,
      reasoning_effort: "low",
    },
    90_000,
  );
  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) throw new Error("Sarvam chat completion returned empty content");
  return content;
}

export function extractJsonObject(text: string): Record<string, unknown> {
  const fenced = text.match(/```(?:json)?\s*(\{[\s\S]*\})\s*```/);
  const candidate = fenced?.[1] ?? text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  const parsed = JSON.parse(candidate) as unknown;
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("Analysis JSON must be an object");
  }
  return parsed as Record<string, unknown>;
}

export async function analyzeWithSarvam(documentText: string, language: LanguageCode): Promise<AnalysisReport> {
  const content = await chatCompletion([
    {
      role: "system",
      content:
        "You are SignSafe, a careful reviewer of Indian bank, insurance, loan, and lease paperwork. Find hidden fees, bundled products, auto-renewals, and signature boxes a customer can skip. Reply with JSON only.",
    },
    {
      role: "user",
      content: `Analyse this document and return JSON with this shape:
{
  "verdict": "DONT_SIGN_YET" | "WATCH_OUT" | "SAFE",
  "risk_level": "low" | "medium" | "high" | "critical",
  "summary": "plain-language overview",
  "hidden_annual_cost_inr": 0,
  "hidden_cost_note": "",
  "hidden_fees": [{"name":"","amount":"","annual_inr":0,"clause":"","page":0,"why_it_matters":""}],
  "bundled_products": [{"name":"","clause":"","page":0,"opt_out":""}],
  "signature_boxes": [{"id":"","label":"","page":0,"required":true,"can_skip":false,"action":"SIGN","warning":""}],
  "risky_clauses": [{"id":"","title":"","text":"","risk":"low|medium|high|critical","page":0,"citation":""}],
  "warnings_for_speech": ["short urgent warning sentences"],
  "pushback_email": {"subject":"","body":""},
  "suggested_questions": ["", "", ""]
}
Preferred reply language for summary and warnings: ${language}

Document:
${documentText.slice(0, 100000)}`,
    },
  ]);
  return normalizeReport(extractJsonObject(content));
}

export async function scoreClauseWithPrism(clauseText: string): Promise<Record<string, unknown>> {
  return postJson("/v2/systemone", {
    model: process.env.SARVAM_PRISM_MODEL || "sarvam-prism",
    state: clauseText.slice(0, 8000),
    questions: {
      hidden_fee: {
        type: "noul",
        instructions: "Does this clause hide a fee, charge, or paid add-on?",
      },
      bundled_product: {
        type: "noul",
        instructions: "Does this clause bundle an extra product the customer may not want?",
      },
      risk: {
        type: "score",
        instructions: "Rate how risky this clause is for a retail customer in India.",
        criteria: ["low", "medium", "high", "critical"],
      },
    },
  });
}

export async function translateText(
  text: string,
  target: LanguageCode,
  source: LanguageCode | "auto" = "auto",
): Promise<string> {
  if (!text.trim() || target === source || target === "en-IN" && source === "en-IN") {
    return text;
  }
  const model = process.env.SARVAM_TRANSLATE_MODEL || "mayura:v1";
  const snippet = text.slice(0, 1000);
  const data = await postJson<{ translated_text?: string }>("/translate", {
    input: snippet,
    source_language_code: source,
    target_language_code: target,
    model,
    mode: "formal",
  });
  return data.translated_text || text;
}

export async function synthesizeSpeech(input: {
  text: string;
  language: LanguageCode;
  persona: PersonaId;
}): Promise<{ clips: string[]; spokenLanguage: LanguageCode; note?: string }> {
  const language = getLanguage(input.language);
  const spokenLanguage = language.tts ? language.code : language.speechFallback;
  const persona = getPersona(input.persona);
  const chunks = chunkTextForTts(input.text);
  if (!chunks.length) throw new Error("Nothing to speak");

  const clips: string[] = [];
  for (const chunk of chunks) {
    const data = await postJson<{ audios?: string[] }>(
      "/text-to-speech",
      {
        text: chunk,
        target_language_code: spokenLanguage,
        language_code: spokenLanguage,
        speaker: persona.speaker,
        model: ttsModel(),
        pace: persona.pace,
        pitch: persona.pitch,
        enable_preprocessing: true,
      },
      TTS_TIMEOUT_MS,
    );
    const first = data.audios?.[0];
    if (!first) throw new Error("TTS response did not include audio");
    clips.push(first);
  }

  return {
    clips,
    spokenLanguage,
    note: undefined,
  };
}

export async function transcribeAudio(input: {
  bytes: Uint8Array;
  filename: string;
  contentType: string;
  language?: LanguageCode;
}): Promise<string> {
  const form = new FormData();
  form.set("file", new Blob([Buffer.from(input.bytes)], { type: input.contentType }), input.filename);
  form.set("model", process.env.SARVAM_STT_MODEL || "saaras:v4");
  form.set("mode", "transcribe");
  if (input.language) form.set("language_code", input.language);

  await assertLiveBudget();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60_000);
  try {
    const response = await fetch(`${BASE_URL}/speech-to-text`, {
      method: "POST",
      headers: headers(false),
      body: form,
      signal: controller.signal,
    });
    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`Sarvam speech-to-text failed (${response.status}): ${detail.slice(0, 240)}`);
    }
    const payload = (await response.json()) as { transcript?: string };
    return (payload.transcript || "").trim();
  } finally {
    clearTimeout(timer);
  }
}

export async function answerWithSarvam(input: {
  question: string;
  analysis: AnalysisReport;
  excerpt: string;
  language: LanguageCode;
}): Promise<string> {
  return chatCompletion(
    [
      {
        role: "system",
        content: `You are SignSafe. Answer only from the analysed document. Be concrete about signature boxes, fees, and bundled products. Reply in ${input.language}.`,
      },
      {
        role: "user",
        content: `Analysis JSON:\n${JSON.stringify(input.analysis).slice(0, 20000)}\n\nDocument excerpt:\n${input.excerpt.slice(0, 20000)}\n\nQuestion: ${input.question}`,
      },
    ],
    1024,
  );
}

function normalizeReport(raw: Record<string, unknown>): AnalysisReport {
  const verdictRaw = String(raw.verdict || "").toUpperCase().replace(/\s+/g, "_");
  const verdict =
    verdictRaw.includes("SAFE") && !verdictRaw.includes("DONT")
      ? "SAFE"
      : verdictRaw.includes("WATCH")
        ? "WATCH_OUT"
        : "DONT_SIGN_YET";
  const risk = String(raw.risk_level || "high").toLowerCase();
  return {
    verdict,
    risk_level: (["low", "medium", "high", "critical"].includes(risk) ? risk : "high") as AnalysisReport["risk_level"],
    summary: String(raw.summary || "Review the flagged clauses before you sign."),
    hidden_annual_cost_inr: Number(raw.hidden_annual_cost_inr || 0) || 0,
    hidden_cost_note: String(raw.hidden_cost_note || ""),
    hidden_fees: Array.isArray(raw.hidden_fees) ? (raw.hidden_fees as AnalysisReport["hidden_fees"]) : [],
    bundled_products: Array.isArray(raw.bundled_products)
      ? (raw.bundled_products as AnalysisReport["bundled_products"])
      : [],
    signature_boxes: Array.isArray(raw.signature_boxes)
      ? (raw.signature_boxes as AnalysisReport["signature_boxes"]).map((box, index) => ({
          id: box.id || `box-${index + 1}`,
          label: box.label || `Signature ${index + 1}`,
          page: Number(box.page || 0),
          required: Boolean(box.required),
          can_skip: Boolean(box.can_skip),
          action: box.can_skip ? "SKIP" : "SIGN",
          warning: box.warning || "",
        }))
      : [],
    risky_clauses: Array.isArray(raw.risky_clauses)
      ? (raw.risky_clauses as AnalysisReport["risky_clauses"])
      : [],
    warnings_for_speech: Array.isArray(raw.warnings_for_speech)
      ? (raw.warnings_for_speech as string[])
      : [],
    pushback_email: {
      subject: String((raw.pushback_email as { subject?: string } | undefined)?.subject || "Please clarify before I sign"),
      body: String((raw.pushback_email as { body?: string } | undefined)?.body || ""),
    },
    suggested_questions: Array.isArray(raw.suggested_questions)
      ? (raw.suggested_questions as string[])
      : ["Which signature boxes can I skip?", "What is the yearly hidden cost?"],
  };
}
