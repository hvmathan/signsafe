import type { LanguageCode } from "./languages";

export type Verdict = "DONT_SIGN_YET" | "WATCH_OUT" | "SAFE";
export type Severity = "low" | "medium" | "high" | "critical";
export type PersonaId = "strict-parent" | "calm-chief" | "hype-commentator";
export type SampleId = "salary-kit" | "health-renewal" | "bengaluru-rent";
export type Mode = "demo" | "live";

export type HiddenFee = {
  name: string;
  amount: string;
  annual_inr?: number;
  clause: string;
  page?: number;
  why_it_matters: string;
};

export type BundledProduct = {
  name: string;
  clause: string;
  page?: number;
  opt_out: string;
};

export type SignatureBox = {
  id: string;
  label: string;
  page: number;
  required: boolean;
  can_skip: boolean;
  action: "SIGN" | "SKIP";
  warning: string;
};

export type RiskyClause = {
  id: string;
  title: string;
  text: string;
  risk: Severity;
  page?: number;
  citation: string;
};

export type PushbackEmail = {
  subject: string;
  body: string;
};

export type AnalysisReport = {
  verdict: Verdict;
  risk_level: Severity;
  summary: string;
  hidden_annual_cost_inr: number;
  hidden_cost_note: string;
  hidden_fees: HiddenFee[];
  bundled_products: BundledProduct[];
  signature_boxes: SignatureBox[];
  risky_clauses: RiskyClause[];
  warnings_for_speech: string[];
  pushback_email: PushbackEmail;
  suggested_questions: string[];
};

export type AnalyzeResponse = {
  document_id: string;
  status: "analyzed";
  mode: Mode;
  filename: string;
  language: LanguageCode;
  sample_id?: SampleId;
  page_count?: number;
  extracted_chars: number;
  excerpt: string;
  analysis: AnalysisReport;
  localized: {
    summary: string;
    warnings_for_speech: string[];
    pushback_email: PushbackEmail;
  };
};

export type AudioResponse = {
  mode: Mode;
  language: LanguageCode;
  spoken_language: LanguageCode;
  persona: PersonaId;
  text: string;
  chunks: string[];
  audio_base64: string | null;
  audio_clips: string[];
  mime_type: string | null;
  fallback: "speechSynthesis" | null;
  note?: string;
};

export type QaResponse = {
  mode: Mode;
  document_id: string;
  transcript: string;
  answer: string;
  spoken_answer: string;
  citations: string[];
  audio_base64: string | null;
  fallback: "speechSynthesis" | null;
};

export type StatusResponse = {
  mode: Mode;
  live: boolean;
  live_available: boolean;
  tts_model: string;
  languages: LanguageCode[];
};
