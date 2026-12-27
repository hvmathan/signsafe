import { inflateRawSync } from "node:zlib";
import { toDictateLanguage, toDubbingLanguage, type LanguageCode } from "./languages";
import { consumeLiveDailyCall } from "./rate-limit";
import { extractJsonObject, LiveCapError } from "./sarvam";
import type {
  AnalysisReport,
  DictateComparison,
  DubbedWarning,
  ReviewerResult,
  SecondOpinion,
  Severity,
} from "./types";
import { compareSpokenPromises } from "./demo-suite";

const BASE_URL = (process.env.SARVAM_API_BASE_URL || "https://api.sarvam.ai").replace(/\/$/, "");
const AGENTS_BASE = (
  process.env.SARVAM_MANAGED_AGENTS_BASE_URL || "https://chat.sarvamclaw.sarvam.ai"
).replace(/\/$/, "");
const DOC_TERMINAL = new Set(["completed", "partially_completed", "failed", "rejected"]);
const DUB_TERMINAL = new Set(["completed", "partial_failure", "failed", "deleted"]);

const FINANCIAL_VOCAB = [
  { word: "Demat", sounds_like: ["D mat", "dematt", "D-mat"], description: "Dematerialised securities account" },
  { word: "AMC", sounds_like: ["A M C", "annual maintenance"], description: "Annual maintenance charge" },
  { word: "NACH", sounds_like: ["nach", "N A C H"], description: "National Automated Clearing House mandate" },
  { word: "co-pay", sounds_like: ["copay", "co pay", "ko pay"], description: "Insurance co-payment" },
  { word: "KYC", sounds_like: ["K Y C"], description: "Know Your Customer" },
];

const PROMISE_OUTPUT_RULES = `Write every value in English.
Return only one JSON object with exactly these keys, and no other text. Use null when a value was not said.
"promises": array of strings — each distinct promise the speaker says a bank, insurer, landlord, or agent made
"products_mentioned": array of strings — products or charges named, keeping terms such as Demat, AMC, NACH, co-pay
"speaker_role": string | null — bank, insurer, landlord, broker, or unknown`;

async function assertLiveBudget() {
  const budget = await consumeLiveDailyCall();
  if (!budget.ok) throw new LiveCapError(budget.retryAfter);
}

function apiKey(): string {
  const key = process.env.SARVAM_API_KEY;
  if (!key) throw new Error("SARVAM_API_KEY is not set");
  return key;
}

function subscriptionHeaders(json = false): HeadersInit {
  return {
    "api-subscription-key": apiKey(),
    ...(json ? { "Content-Type": "application/json" } : {}),
  };
}

function chatHeaders(): HeadersInit {
  const key = apiKey();
  return {
    "api-subscription-key": key,
    Authorization: `Bearer ${key}`,
    "Content-Type": "application/json",
  };
}

function agentHeaders(): HeadersInit {
  return {
    Authorization: `Bearer ${apiKey()}`,
    "X-Panja-Origin": "managed_agents",
    "Content-Type": "application/json",
  };
}

async function readError(response: Response): Promise<string> {
  const detail = await response.text();
  return detail.slice(0, 240);
}

export function tokenFactoryModel(): string {
  return process.env.SARVAM_TOKEN_FACTORY_MODEL || "glm5.3-flash";
}

export function tokenFactoryLabel(model = tokenFactoryModel()): string {
  if (model.startsWith("deepseek")) return `DeepSeek (${model})`;
  if (model.startsWith("qwen")) return `Qwen (${model})`;
  if (model.startsWith("glm")) return `GLM (${model})`;
  if (model.startsWith("gemma")) return `Gemma (${model})`;
  return model;
}

export async function tokenFactoryChat(
  messages: { role: string; content: string }[],
  maxTokens = 2048,
): Promise<string> {
  await assertLiveBudget();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90_000);
  try {
    const response = await fetch(`${BASE_URL}/v2/chat/completions`, {
      method: "POST",
      headers: chatHeaders(),
      body: JSON.stringify({
        model: tokenFactoryModel(),
        messages,
        temperature: 0.1,
        max_tokens: maxTokens,
        reasoning_effort: "low",
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`Sarvam Token Factory failed (${response.status}): ${await readError(response)}`);
    }
    const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
    const content = data.choices?.[0]?.message?.content?.trim();
    if (!content) throw new Error("Token Factory returned empty content");
    return content;
  } finally {
    clearTimeout(timer);
  }
}

export async function secondOpinionAudit(
  documentText: string,
  analysis: AnalysisReport,
): Promise<SecondOpinion> {
  const content = await tokenFactoryChat([
    {
      role: "system",
      content:
        "You are a second-opinion auditor for Indian bank, insurance, and lease paperwork. Compare your reading with the first analysis. Reply with JSON only.",
    },
    {
      role: "user",
      content: `First analysis JSON:\n${JSON.stringify({
        hidden_fees: analysis.hidden_fees,
        bundled_products: analysis.bundled_products,
        risky_clauses: analysis.risky_clauses,
      }).slice(0, 12000)}\n\nDocument:\n${documentText.slice(0, 40000)}\n\nReturn JSON:
{
  "summary": "where the two readings agree",
  "agreements": [{"topic":"","sarvam_105b":"","token_factory":"","status":"agree|partial|extra"}],
  "additional_flags": [{"title":"","detail":"","risk":"low|medium|high|critical"}]
}`,
    },
  ]);
  return normalizeSecondOpinion(extractJsonObject(content));
}

export function normalizeSecondOpinion(raw: Record<string, unknown>): SecondOpinion {
  const agreements = Array.isArray(raw.agreements)
    ? (raw.agreements as Record<string, unknown>[]).map((item) => ({
        topic: String(item.topic || "Flagged item"),
        sarvam_105b: String(item.sarvam_105b || ""),
        token_factory: String(item.token_factory || ""),
        status: (["agree", "partial", "extra"].includes(String(item.status))
          ? String(item.status)
          : "agree") as SecondOpinion["agreements"][number]["status"],
      }))
    : [];
  const additional = Array.isArray(raw.additional_flags)
    ? (raw.additional_flags as Record<string, unknown>[]).map((item) => ({
        title: String(item.title || "Additional clause"),
        detail: String(item.detail || ""),
        risk: (["low", "medium", "high", "critical"].includes(String(item.risk))
          ? String(item.risk)
          : "medium") as Severity,
      }))
    : [];
  return {
    model: tokenFactoryModel(),
    model_label: tokenFactoryLabel(),
    summary: String(raw.summary || "Second-opinion pass completed."),
    agreements,
    additional_flags: additional,
  };
}

export async function dictateClip(input: {
  bytes: Uint8Array;
  filename: string;
  contentType: string;
  language?: LanguageCode;
  outputRules?: string;
}): Promise<{ transcript: string; text: string; outputText: string | null }> {
  const form = new FormData();
  form.set("file", new Blob([Buffer.from(input.bytes)], { type: input.contentType }), input.filename);
  if (input.language) form.set("language_code", toDictateLanguage(input.language));
  form.set("mode", "codemix");
  form.set(
    "style",
    JSON.stringify({
      preset: "clean",
      rules: "Keep Indian financial terms such as Demat, AMC, NACH, co-pay, KYC and NACH in Latin letters.",
    }),
  );
  form.set("vocabulary", JSON.stringify(FINANCIAL_VOCAB));
  if (input.outputRules) form.set("output_rules", input.outputRules.slice(0, 4000));

  await assertLiveBudget();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90_000);
  try {
    const response = await fetch(`${BASE_URL}/v2/dictate`, {
      method: "POST",
      headers: {
        "api-subscription-key": apiKey(),
        Authorization: `Bearer ${apiKey()}`,
      },
      body: form,
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`Sarvam Dictate failed (${response.status}): ${await readError(response)}`);
    }
    const payload = (await response.json()) as {
      transcript?: string;
      text?: string;
      output?: { text?: string | null };
    };
    return {
      transcript: (payload.transcript || "").trim(),
      text: (payload.text || payload.transcript || "").trim(),
      outputText: payload.output?.text?.trim() || null,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function dictateAndCompare(input: {
  bytes?: Uint8Array;
  filename?: string;
  contentType?: string;
  spokenText?: string;
  language: LanguageCode;
  analysis: AnalysisReport;
}): Promise<DictateComparison> {
  let finished = (input.spokenText || "").trim();
  let transcript = finished;
  let structured: string[] = [];

  if (input.bytes?.byteLength) {
    const dictated = await dictateClip({
      bytes: input.bytes,
      filename: input.filename || "promise.webm",
      contentType: input.contentType || "audio/webm",
      language: input.language,
      outputRules: PROMISE_OUTPUT_RULES,
    });
    transcript = dictated.transcript || dictated.text;
    finished = dictated.text || dictated.transcript;
    structured = parsePromiseOutput(dictated.outputText);
  }

  if (!finished) throw new Error("Dictate did not return a transcript.");
  const comparison = compareSpokenPromises(finished, input.analysis, "live");
  return {
    ...comparison,
    transcript,
    finished_text: finished,
    structured_promises: structured.length ? structured : comparison.structured_promises,
  };
}

function parsePromiseOutput(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const parsed = extractJsonObject(raw);
    return Array.isArray(parsed.promises)
      ? (parsed.promises as unknown[]).map((item) => String(item)).filter(Boolean)
      : [];
  } catch {
    return [];
  }
}

export async function parsePdfWithDocumentAi(input: {
  fileBytes: Uint8Array;
  filename: string;
  language: LanguageCode;
}): Promise<{ text: string; pageCount?: number }> {
  const form = new FormData();
  form.set(
    "file",
    new Blob([Buffer.from(input.fileBytes)], { type: "application/pdf" }),
    input.filename || "document.pdf",
  );
  form.set("language", input.language === "od-IN" ? "od-IN" : input.language);
  form.set("output_format", "md");
  form.set("content_type", "printed");
  form.set("model", process.env.SARVAM_VISION_MODEL || "sarvam-vision-v1");
  form.set("digital_text", "true");

  await assertLiveBudget();
  const created = await fetch(`${BASE_URL}/doc-ai/v1/job/parse`, {
    method: "POST",
    headers: subscriptionHeaders(false),
    body: form,
  });
  if (!created.ok) {
    throw new Error(`Document AI parse failed (${created.status}): ${await readError(created)}`);
  }
  const job = (await created.json()) as { job_id?: string };
  if (!job.job_id) throw new Error("Document AI did not return a job_id");

  const deadline = Date.now() + 40_000;
  let status = "pending";
  while (Date.now() < deadline) {
    const poll = await fetch(`${BASE_URL}/doc-ai/v1/job/${job.job_id}/status`, {
      headers: subscriptionHeaders(false),
    });
    if (poll.ok) {
      const snapshot = (await poll.json()) as { status?: string };
      status = snapshot.status || status;
      if (DOC_TERMINAL.has(status)) break;
    }
    await sleep(2000);
  }
  if (status === "failed" || status === "rejected") {
    throw new Error(`Document AI parse ${status}`);
  }
  if (!DOC_TERMINAL.has(status)) {
    throw new Error("Document AI parse timed out");
  }

  const results = await fetch(`${BASE_URL}/doc-ai/v1/job/${job.job_id}/results`, {
    headers: subscriptionHeaders(false),
  });
  if (results.ok) {
    const payload = (await results.json()) as unknown;
    const text = collectDocAiText(payload).trim();
    if (text) return { text };
  }

  const download = await fetch(`${BASE_URL}/doc-ai/v1/job/${job.job_id}/download-url`, {
    headers: subscriptionHeaders(false),
  });
  if (!download.ok) {
    throw new Error("Document AI download URL was unavailable");
  }
  const link = (await download.json()) as { url?: string };
  if (!link.url) throw new Error("Document AI did not return a download URL");
  const fileResponse = await fetch(link.url);
  if (!fileResponse.ok) throw new Error("Document AI download failed");
  const bytes = new Uint8Array(await fileResponse.arrayBuffer());
  const text = extractTextFromDownload(bytes).trim();
  if (!text) throw new Error("Document AI returned empty text");
  return { text };
}

function collectDocAiText(payload: unknown): string {
  if (!payload) return "";
  if (typeof payload === "string") return payload;
  if (Array.isArray(payload)) return payload.map(collectDocAiText).filter(Boolean).join("\n");
  if (typeof payload === "object") {
    const record = payload as Record<string, unknown>;
    const direct = [record.text, record.markdown, record.content, record.page_text]
      .filter((value) => typeof value === "string")
      .join("\n");
    const nested = [record.blocks, record.pages, record.results, record.data, record.documents]
      .map(collectDocAiText)
      .filter(Boolean)
      .join("\n");
    return [direct, nested].filter(Boolean).join("\n");
  }
  return "";
}

function extractTextFromDownload(content: Uint8Array): string {
  if (content[0] === 0x50 && content[1] === 0x4b) {
    return unzipTextFiles(content).join("\n\n");
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(content);
}

function unzipTextFiles(bytes: Uint8Array): string[] {
  const texts: string[] = [];
  let offset = 0;
  while (offset + 30 <= bytes.length) {
    if (bytes[offset] !== 0x50 || bytes[offset + 1] !== 0x4b || bytes[offset + 2] !== 0x03 || bytes[offset + 3] !== 0x04) {
      break;
    }
    const method = bytes[offset + 8] | (bytes[offset + 9] << 8);
    const compressed = readU32(bytes, offset + 18);
    const nameLen = bytes[offset + 26] | (bytes[offset + 27] << 8);
    const extraLen = bytes[offset + 28] | (bytes[offset + 29] << 8);
    const name = new TextDecoder().decode(bytes.slice(offset + 30, offset + 30 + nameLen));
    const dataStart = offset + 30 + nameLen + extraLen;
    const data = bytes.slice(dataStart, dataStart + compressed);
    offset = dataStart + compressed;
    if (name.endsWith("/")) continue;
    if (!/\.(md|txt|html|json)$/i.test(name)) continue;
    try {
      const raw = method === 0 ? data : method === 8 ? inflateRawSync(data) : null;
      if (raw) texts.push(new TextDecoder("utf-8", { fatal: false }).decode(raw));
    } catch {
      // Skip a damaged zip entry and keep any readable files.
    }
  }
  return texts;
}

function readU32(bytes: Uint8Array, offset: number): number {
  return (
    bytes[offset] |
    (bytes[offset + 1] << 8) |
    (bytes[offset + 2] << 16) |
    (bytes[offset + 3] << 24)
  ) >>> 0;
}

export async function createAndStartDubbingJob(input: {
  audio: Uint8Array;
  contentType: string;
  sourceLanguage: LanguageCode;
  targetLanguages: LanguageCode[];
  jobName: string;
}): Promise<{ job_id: string; status: string }> {
  const targets = input.targetLanguages
    .map(toDubbingLanguage)
    .filter((code) => code !== toDubbingLanguage(input.sourceLanguage));
  if (!targets.length) throw new Error("Choose at least one target language to dub into.");

  await assertLiveBudget();
  const created = await fetch(`${BASE_URL}/dubbing/jobs`, {
    method: "POST",
    headers: subscriptionHeaders(true),
    body: JSON.stringify({
      src_lang: toDubbingLanguage(input.sourceLanguage),
      target_langs: targets,
      export_options: ["audio"],
      voice_cloning: true,
      num_speakers: 1,
      editor_flow: false,
      register: "modern-colloquial",
      job_name: input.jobName,
    }),
  });
  if (!created.ok) {
    throw new Error(`Dubbing job create failed (${created.status}): ${await readError(created)}`);
  }
  const payload = (await created.json()) as {
    data?: { job_id?: string; upload_url?: string };
    job_id?: string;
    upload_url?: string;
  };
  const jobId = payload.data?.job_id || payload.job_id;
  const uploadUrl = payload.data?.upload_url || payload.upload_url;
  if (!jobId || !uploadUrl) throw new Error("Dubbing job did not return an upload URL");

  const uploaded = await fetch(uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Type": input.contentType || "audio/wav",
      "x-ms-blob-type": "BlockBlob",
    },
    body: Buffer.from(input.audio),
  });
  if (!uploaded.ok) {
    throw new Error(`Dubbing upload failed (${uploaded.status})`);
  }

  const started = await fetch(`${BASE_URL}/dubbing/jobs/${jobId}/start`, {
    method: "POST",
    headers: subscriptionHeaders(false),
  });
  if (!started.ok) {
    throw new Error(`Dubbing start failed (${started.status}): ${await readError(started)}`);
  }
  return { job_id: jobId, status: "queued" };
}

export async function pollDubbingExports(jobId: string): Promise<{
  status: string;
  dubbed: { language: string; download_url: string }[];
}> {
  const deadline = Date.now() + 25_000;
  let status = "queued";
  while (Date.now() < deadline) {
    const live = await fetch(`${BASE_URL}/dubbing/jobs/${jobId}/live-status`, {
      headers: subscriptionHeaders(false),
    });
    if (live.ok) {
      const snapshot = (await live.json()) as { data?: { status?: string }; status?: string };
      status = snapshot.data?.status || snapshot.status || status;
      if (DUB_TERMINAL.has(status)) break;
    }
    await sleep(2500);
  }

  const exportsResponse = await fetch(`${BASE_URL}/dubbing/jobs/${jobId}/export-status?limit=100`, {
    headers: subscriptionHeaders(false),
  });
  const dubbed: { language: string; download_url: string }[] = [];
  if (exportsResponse.ok) {
    const payload = (await exportsResponse.json()) as {
      data?: { exports?: { target_language?: string; export_type?: string; status?: string; download_url?: string }[] };
      exports?: { target_language?: string; export_type?: string; status?: string; download_url?: string }[];
    };
    const rows = payload.data?.exports || payload.exports || [];
    for (const row of rows) {
      if (row.status === "completed" && row.download_url && (row.export_type === "audio" || !row.export_type)) {
        dubbed.push({ language: row.target_language || "", download_url: row.download_url });
      }
    }
  }
  return { status, dubbed };
}

export async function createClonedVoice(input: {
  bytes: Uint8Array;
  filename: string;
  contentType: string;
  language: LanguageCode;
  name: string;
}): Promise<{ voice_id: string; reference_text?: string }> {
  const form = new FormData();
  form.set("file", new Blob([Buffer.from(input.bytes)], { type: input.contentType }), input.filename);
  form.set("name", input.name.slice(0, 100));
  form.set("language", input.language);
  form.set("style", "conversational");
  form.set("remove_background_noise", "true");

  await assertLiveBudget();
  const response = await fetch(`${BASE_URL}/voices/create`, {
    method: "POST",
    headers: subscriptionHeaders(false),
    body: form,
  });
  if (!response.ok) {
    throw new Error(`Voice create failed (${response.status}): ${await readError(response)}`);
  }
  const payload = (await response.json()) as {
    data?: { voice_id?: string; reference_text?: string };
    voice_id?: string;
  };
  const voiceId = payload.data?.voice_id || payload.voice_id;
  if (!voiceId) throw new Error("Voice create did not return a voice_id");
  return { voice_id: voiceId, reference_text: payload.data?.reference_text };
}

export async function cloneVoiceSpeech(input: {
  voiceId: string;
  text: string;
  language: LanguageCode;
}): Promise<string> {
  const form = new FormData();
  form.set("voice_id", input.voiceId);
  form.set("text", input.text.slice(0, 1000));
  form.set("language_code", input.language);
  form.set("output_audio_codec", "wav");

  await assertLiveBudget();
  const response = await fetch(`${BASE_URL}/voices/clone`, {
    method: "POST",
    headers: subscriptionHeaders(false),
    body: form,
  });
  if (!response.ok) {
    throw new Error(`Voice clone failed (${response.status}): ${await readError(response)}`);
  }
  const payload = (await response.json()) as { audio_b64?: string; audio?: string };
  const audio = payload.audio_b64 || payload.audio;
  if (!audio) throw new Error("Voice clone did not return audio");
  return audio;
}

const REVIEWER_INSTRUCTIONS = `You are SignSafe Reviewer & Pushback Drafter.
Review flagged Indian bank, insurance, and rental clauses against RBI, IRDAI, and ordinary rental fairness norms.
Draft a polite pushback email asking to remove optional fees or signature boxes before signing.
Reply with JSON only:
{
  "norms_checked": [{"norm":"","finding":""}],
  "steps": [{"title":"","detail":""}],
  "pushback_email": {"subject":"","body":""}
}`;

let cachedReviewerAgentId: string | null = process.env.SARVAM_REVIEWER_AGENT_ID || null;

export async function runManagedReviewer(input: {
  analysis: AnalysisReport;
  excerpt: string;
  language: LanguageCode;
}): Promise<ReviewerResult> {
  try {
    const agentId = await ensureReviewerAgent();
    const sessionId = await createAgentSession(agentId);
    const reply = await sendAgentTurn({
      agentId,
      sessionId,
      text: `Language: ${input.language}\nAnalysis:\n${JSON.stringify(input.analysis).slice(0, 16000)}\n\nExcerpt:\n${input.excerpt.slice(0, 8000)}`,
    });
    return normalizeReviewer(extractJsonObject(reply), "live");
  } catch (error) {
    if (error instanceof LiveCapError) throw error;
    const fallback = await tokenFactoryChat(
      [
        { role: "system", content: REVIEWER_INSTRUCTIONS },
        {
          role: "user",
          content: `Managed Agents was unavailable, so complete the same reviewer task.\nAnalysis:\n${JSON.stringify(input.analysis).slice(0, 16000)}\n\nExcerpt:\n${input.excerpt.slice(0, 8000)}`,
        },
      ],
      2048,
    );
    const result = normalizeReviewer(extractJsonObject(fallback), "live");
    result.note =
      error instanceof Error
        ? `Managed Agents fallback: ${error.message.slice(0, 140)}`
        : "Managed Agents fallback used Token Factory.";
    return result;
  }
}

async function ensureReviewerAgent(): Promise<string> {
  if (cachedReviewerAgentId) return cachedReviewerAgentId;
  await assertLiveBudget();
  const listed = await fetch(`${AGENTS_BASE}/v2/agents?limit=50&offset=0`, {
    headers: agentHeaders(),
  });
  if (listed.ok) {
    const payload = (await listed.json()) as { data?: { id?: string; name?: string }[] };
    const existing = payload.data?.find((agent) => agent.name === "signsafe-reviewer");
    if (existing?.id) {
      cachedReviewerAgentId = existing.id;
      return existing.id;
    }
  }

  const created = await fetch(`${AGENTS_BASE}/v2/agents`, {
    method: "POST",
    headers: agentHeaders(),
    body: JSON.stringify({
      name: "signsafe-reviewer",
      instructions: REVIEWER_INSTRUCTIONS,
    }),
  });
  if (!created.ok) {
    throw new Error(`Managed Agents create failed (${created.status}): ${await readError(created)}`);
  }
  const agent = (await created.json()) as { id?: string };
  if (!agent.id) throw new Error("Managed Agents did not return an agent id");

  await fetch(`${AGENTS_BASE}/v2/agents/${agent.id}/versions`, {
    method: "POST",
    headers: agentHeaders(),
    body: JSON.stringify({ note: "SignSafe reviewer" }),
  });
  await fetch(`${AGENTS_BASE}/v2/agents/${agent.id}/deploy`, {
    method: "POST",
    headers: agentHeaders(),
    body: JSON.stringify({ version: 1 }),
  });
  cachedReviewerAgentId = agent.id;
  return agent.id;
}

async function createAgentSession(agentId: string): Promise<string> {
  await assertLiveBudget();
  const response = await fetch(`${AGENTS_BASE}/v1/conversations`, {
    method: "POST",
    headers: agentHeaders(),
    body: JSON.stringify({ agentId }),
  });
  if (!response.ok) {
    throw new Error(`Managed Agents session failed (${response.status}): ${await readError(response)}`);
  }
  const payload = (await response.json()) as { id?: string };
  if (!payload.id) throw new Error("Managed Agents did not return a session id");
  return payload.id;
}

async function sendAgentTurn(input: { agentId: string; sessionId: string; text: string }): Promise<string> {
  await assertLiveBudget();
  const response = await fetch(`${AGENTS_BASE}/v1/responses`, {
    method: "POST",
    headers: agentHeaders(),
    body: JSON.stringify({
      id: input.sessionId,
      agentId: input.agentId,
      message: {
        id: crypto.randomUUID(),
        role: "user",
        parts: [{ type: "text", text: input.text }],
      },
    }),
  });
  if (!response.ok) {
    throw new Error(`Managed Agents turn failed (${response.status}): ${await readError(response)}`);
  }
  const raw = await response.text();
  const collected = collectSseText(raw);
  if (collected.trim()) return collected;
  try {
    const json = JSON.parse(raw) as { output_text?: string; text?: string };
    return json.output_text || json.text || raw;
  } catch {
    return raw;
  }
}

function collectSseText(raw: string): string {
  const chunks: string[] = [];
  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("data:")) continue;
    const data = trimmed.slice(5).trim();
    if (!data || data === "[DONE]") continue;
    try {
      const event = JSON.parse(data) as { type?: string; delta?: string; text?: string };
      if (event.type === "text-delta" && event.delta) chunks.push(event.delta);
      else if (event.text) chunks.push(event.text);
    } catch {
      chunks.push(data);
    }
  }
  return chunks.join("");
}

function normalizeReviewer(raw: Record<string, unknown>, mode: "demo" | "live"): ReviewerResult {
  const email = (raw.pushback_email || {}) as { subject?: string; body?: string };
  return {
    mode,
    agent: "SignSafe Reviewer & Pushback Drafter",
    norms_checked: Array.isArray(raw.norms_checked)
      ? (raw.norms_checked as { norm?: string; finding?: string }[]).map((item) => ({
          norm: String(item.norm || ""),
          finding: String(item.finding || ""),
        }))
      : [],
    steps: Array.isArray(raw.steps)
      ? (raw.steps as { title?: string; detail?: string }[]).map((item) => ({
          title: String(item.title || ""),
          detail: String(item.detail || ""),
        }))
      : [],
    pushback_email: {
      subject: String(email.subject || "Please clarify optional fees before I sign"),
      body: String(email.body || ""),
    },
  };
}

export function voiceAgentsConfigured(): boolean {
  return Boolean(
    process.env.SARVAM_VOICE_WORKSPACE_KEY &&
      process.env.SARVAM_VOICE_ORG_ID &&
      process.env.SARVAM_VOICE_WORKSPACE_ID &&
      process.env.SARVAM_VOICE_APP_ID,
  );
}

export async function fetchVoiceAgentSignedUrl(): Promise<{ url: string; reference_id?: string }> {
  const org = process.env.SARVAM_VOICE_ORG_ID;
  const workspace = process.env.SARVAM_VOICE_WORKSPACE_ID;
  const appId = process.env.SARVAM_VOICE_APP_ID;
  const key = process.env.SARVAM_VOICE_WORKSPACE_KEY;
  if (!org || !workspace || !appId || !key) {
    throw new Error("Voice Agents dashboard IDs are not configured.");
  }
  const url = `https://apps.sarvam.ai/api/app-runtime/orgs/${encodeURIComponent(org)}/workspaces/${encodeURIComponent(workspace)}/apps/${encodeURIComponent(appId)}/url?interaction_type=call`;
  const response = await fetch(url, { headers: { "X-API-Key": key } });
  if (!response.ok) {
    throw new Error(`Voice Agents signed URL failed (${response.status}): ${await readError(response)}`);
  }
  const payload = (await response.json()) as { url?: string; reference_id?: string };
  if (!payload.url) throw new Error("Voice Agents did not return a signed URL");
  return { url: payload.url, reference_id: payload.reference_id };
}

export function mergeDubbedWarnings(
  preview: DubbedWarning[],
  live: { language: string; download_url: string }[],
): DubbedWarning[] {
  return preview.map((item) => {
    const dubLang = toDubbingLanguage(item.language);
    const match = live.find((row) => row.language === dubLang || row.language === item.language);
    return { ...item, audio_url: match?.download_url || null };
  });
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
