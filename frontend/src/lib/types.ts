import type { LanguageCode } from "./languages";

export type Verdict = "DONT_SIGN_YET" | "WATCH_OUT" | "SAFE";
export type Severity = "low" | "medium" | "high" | "critical";
export type PersonaId = "strict-parent" | "calm-chief" | "hype-commentator";
export type SampleId = "salary-kit" | "health-renewal" | "bengaluru-rent";
export type Mode = "demo" | "live";
export type ParseEngine = "sample" | "text" | "unpdf" | "document-ai";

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

export type SecondOpinionItem = {
  topic: string;
  sarvam_105b: string;
  token_factory: string;
  status: "agree" | "partial" | "extra";
};

export type SecondOpinion = {
  model: string;
  model_label: string;
  summary: string;
  agreements: SecondOpinionItem[];
  additional_flags: { title: string; detail: string; risk: Severity }[];
};

export type PromiseCheckItem = {
  promise: string;
  clause: string;
  note: string;
};

export type DictateComparison = {
  mode: Mode;
  transcript: string;
  finished_text: string;
  structured_promises: string[];
  matches: PromiseCheckItem[];
  contradictions: PromiseCheckItem[];
  note?: string;
};

export type ReviewerStep = {
  title: string;
  detail: string;
};

export type ReviewerResult = {
  mode: Mode;
  agent: string;
  norms_checked: { norm: string; finding: string }[];
  steps: ReviewerStep[];
  pushback_email: PushbackEmail;
  note?: string;
};

export type DubbedWarning = {
  language: LanguageCode;
  text: string;
  audio_url?: string | null;
};

export type StudioResult = {
  mode: Mode;
  action: "dub" | "clone";
  dubbed_warnings: DubbedWarning[];
  voice_id?: string | null;
  audio_base64?: string | null;
  mime_type?: string | null;
  job_id?: string | null;
  fallback: "speechSynthesis" | null;
  note?: string;
};

export type PipelineStage = {
  id: string;
  name: string;
  product: string;
  mode: Mode | "skipped";
  latency_ms: number;
  detail: string;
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
  document_text: string;
  parse_engine: ParseEngine;
  analysis: AnalysisReport;
  second_opinion: SecondOpinion;
  pipeline: PipelineStage[];
  notice?: string;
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
  note?: string;
};

export type StatusResponse = {
  mode: Mode;
  live: boolean;
  live_available: boolean;
  passcode_required: boolean;
  tts_model: string;
  languages: LanguageCode[];
  voice_agents_ready: boolean;
};
