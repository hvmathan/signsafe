import type {
  AnalysisReport,
  AnalyzeResponse,
  AudioResponse,
  PersonaId,
  QaResponse,
  SampleId,
  StatusResponse,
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
    }),
  });
  return parseJson<QaResponse>(response);
}
