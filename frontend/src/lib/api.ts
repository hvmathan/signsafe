export type RiskLevel = "low" | "medium" | "high" | "critical";

export type HiddenFee = {
  name?: string;
  amount?: string;
  clause?: string;
  why_it_matters?: string;
};

export type BundledProduct = {
  name?: string;
  clause?: string;
  opt_out?: string;
};

export type SignatureBox = {
  label?: string;
  page?: number;
  required?: boolean;
  can_skip?: boolean;
  warning?: string;
};

export type AnalysisReport = {
  risk_level?: RiskLevel | string;
  summary?: string;
  hidden_fees?: HiddenFee[];
  bundled_products?: BundledProduct[];
  signature_boxes?: SignatureBox[];
  risky_clauses?: { title?: string; text?: string; risk?: string }[];
  warnings_for_speech?: string[];
  pushback_email?: { subject?: string; body?: string };
};

export type DocumentRecord = {
  document_id: string;
  status: string;
  filename?: string;
  language?: string;
  analysis?: AnalysisReport;
  audio_status?: string;
  audio_clips?: { index: number; key: string; text?: string }[];
  error?: string;
};

export type VoiceQaResponse = {
  document_id: string;
  transcript: string;
  answer: string;
  spoken_answer?: string;
  audio_base64?: string | null;
};

const API_URL = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "";

export function apiConfigured(): boolean {
  return Boolean(API_URL);
}

async function parseJson<T>(response: Response): Promise<T> {
  const data = (await response.json()) as T & { error?: string };
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

export async function analyzeDocument(input: {
  file: File;
  language: string;
}): Promise<DocumentRecord> {
  const buffer = await input.file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = "";
  bytes.forEach((value) => {
    binary += String.fromCharCode(value);
  });

  const response = await fetch(`${API_URL}/documents`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      filename: input.file.name,
      content_type: input.file.type || "application/pdf",
      file_base64: btoa(binary),
      language: input.language,
    }),
  });
  return parseJson<DocumentRecord>(response);
}

export async function getDocument(documentId: string): Promise<DocumentRecord> {
  const response = await fetch(`${API_URL}/documents/${documentId}`);
  return parseJson<DocumentRecord>(response);
}

export async function askVoiceQuestion(input: {
  documentId: string;
  question?: string;
  audioBase64?: string;
  language: string;
}): Promise<VoiceQaResponse> {
  const response = await fetch(`${API_URL}/voice-qa`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      document_id: input.documentId,
      question: input.question,
      audio_base64: input.audioBase64,
      language: input.language,
      speak_answer: true,
    }),
  });
  return parseJson<VoiceQaResponse>(response);
}
