import type {
  AnalysisReport,
  AnalyzeResponse,
  AudioResponse,
  DictateComparison,
  PersonaId,
  QaResponse,
  ReviewerResult,
  SampleId,
  StatusResponse,
  StudioResult,
} from "./types";
import type { LanguageCode } from "./languages";

async function parseJson<T>(response: Response): Promise<T> {
  const data = (await response.json()) as T & { error?: string };
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

export async function getStatus(): Promise<StatusResponse> {
  const response = await fetch("/api/status", { credentials: "include" });
  return parseJson<StatusResponse>(response);
}

export async function unlockLiveMode(passcode: string): Promise<{ ok: boolean; live: boolean }> {
  const response = await fetch("/api/unlock", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ passcode }),
  });
  return parseJson<{ ok: boolean; live: boolean }>(response);
}

export async function analyzeDocument(input: {
  file?: File | null;
  text?: string;
  sampleId?: SampleId;
  language: LanguageCode;
  preferDemo?: boolean;
}): Promise<AnalyzeResponse> {
  let file_base64: string | undefined;
  if (input.file) {
    const buffer = await input.file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = "";
    bytes.forEach((value) => {
      binary += String.fromCharCode(value);
    });
    file_base64 = btoa(binary);
  }

  const response = await fetch("/api/analyze", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      filename: input.file?.name,
      content_type: input.file?.type || "application/pdf",
      file_base64,
      text: input.text,
      sample_id: input.sampleId,
      language: input.language,
      prefer_demo: Boolean(input.preferDemo),
    }),
  });
  return parseJson<AnalyzeResponse>(response);
}

export async function generateAudio(input: {
  text?: string;
  analysis?: AnalysisReport;
  sampleId?: SampleId;
  language: LanguageCode;
  persona: PersonaId;
  preferDemo?: boolean;
}): Promise<AudioResponse> {
  const response = await fetch("/api/audio", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      text: input.text,
      analysis: input.analysis,
      sample_id: input.sampleId,
      language: input.language,
      persona: input.persona,
      prefer_demo: Boolean(input.preferDemo),
    }),
  });
  return parseJson<AudioResponse>(response);
}

export async function askQuestion(input: {
  documentId: string;
  question?: string;
  audioBase64?: string;
  contentType?: string;
  filename?: string;
  language: LanguageCode;
  persona: PersonaId;
  analysis: AnalysisReport;
  excerpt: string;
  sampleId?: string;
  preferDemo?: boolean;
}): Promise<QaResponse> {
  const response = await fetch("/api/qa", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      document_id: input.documentId,
      question: input.question,
      audio_base64: input.audioBase64,
      content_type: input.contentType,
      filename: input.filename,
      language: input.language,
      persona: input.persona,
      analysis: input.analysis,
      excerpt: input.excerpt,
      sample_id: input.sampleId,
      speak_answer: true,
      prefer_demo: Boolean(input.preferDemo),
    }),
  });
  return parseJson<QaResponse>(response);
}

export async function compareVerbalPromise(input: {
  analysis: AnalysisReport;
  sampleId?: SampleId;
  language: LanguageCode;
  spokenText?: string;
  audioBase64?: string;
  contentType?: string;
  filename?: string;
  useSample?: boolean;
  preferDemo?: boolean;
}): Promise<DictateComparison> {
  const response = await fetch("/api/dictate", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      analysis: input.analysis,
      sample_id: input.sampleId,
      language: input.language,
      spoken_text: input.spokenText,
      audio_base64: input.audioBase64,
      content_type: input.contentType,
      filename: input.filename,
      use_sample: input.useSample,
      prefer_demo: Boolean(input.preferDemo),
    }),
  });
  return parseJson<DictateComparison>(response);
}

export async function runReviewer(input: {
  analysis: AnalysisReport;
  excerpt: string;
  sampleId?: SampleId;
  language: LanguageCode;
  preferDemo?: boolean;
}): Promise<ReviewerResult> {
  const response = await fetch("/api/reviewer", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      analysis: input.analysis,
      excerpt: input.excerpt,
      sample_id: input.sampleId,
      language: input.language,
      prefer_demo: Boolean(input.preferDemo),
    }),
  });
  return parseJson<ReviewerResult>(response);
}

export async function runContentStudio(input: {
  action: "dub" | "clone";
  analysis: AnalysisReport;
  sampleId?: SampleId;
  language: LanguageCode;
  text?: string;
  audioBase64?: string;
  contentType?: string;
  filename?: string;
  preferDemo?: boolean;
}): Promise<StudioResult> {
  const response = await fetch("/api/studio", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: input.action,
      analysis: input.analysis,
      sample_id: input.sampleId,
      language: input.language,
      text: input.text,
      audio_base64: input.audioBase64,
      content_type: input.contentType,
      filename: input.filename,
      prefer_demo: Boolean(input.preferDemo),
    }),
  });
  return parseJson<StudioResult>(response);
}

export async function startVoiceSession(preferDemo = false): Promise<{
  mode: "demo" | "live";
  ready: boolean;
  signed_url?: string;
  org_id?: string;
  workspace_id?: string;
  app_id?: string;
  note?: string;
}> {
  const response = await fetch("/api/voice-session", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ start: true, prefer_demo: preferDemo }),
  });
  return parseJson(response);
}
