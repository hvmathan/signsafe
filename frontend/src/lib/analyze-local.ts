import { SAMPLE_REPORTS } from "./demo-reports";
import { detectSample } from "./samples";
import type { AnalysisReport, RiskyClause, SampleId, Severity, SignatureBox } from "./types";

const FEE_PATTERNS: { re: RegExp; name: string; risk: Severity }[] = [
  { re: /annual maintenance|amc|₹\s?\d[\d,]*\s*\/\s*yr/i, name: "Annual maintenance charge", risk: "high" },
  { re: /sms alert/i, name: "Paid SMS alerts", risk: "medium" },
  { re: /co-?pay/i, name: "Co-pay", risk: "high" },
  { re: /room[- ]rent/i, name: "Room-rent sub-limit", risk: "critical" },
  { re: /waiting period|pre-existing/i, name: "Waiting period", risk: "high" },
  { re: /escalat/i, name: "Automatic escalation", risk: "high" },
  { re: /painting/i, name: "Painting deduction", risk: "high" },
  { re: /demat|trading account/i, name: "Bundled demat / trading account", risk: "critical" },
  { re: /lock-?in/i, name: "Lock-in penalty", risk: "medium" },
  { re: /auto-?debit|standing instruction/i, name: "Auto-debit of charges", risk: "high" },
];

export function analyzeLocally(text: string, filename = ""): {
  analysis: AnalysisReport;
  sampleId?: SampleId;
} {
  const sample = detectSample(text, filename);
  if (sample) {
    return { analysis: structuredClone(SAMPLE_REPORTS[sample.id]), sampleId: sample.id };
  }
  return { analysis: heuristicReport(text) };
}

function heuristicReport(text: string): AnalysisReport {
  const clauses: RiskyClause[] = [];
  const fees: AnalysisReport["hidden_fees"] = [];
  let score = 0;

  for (const pattern of FEE_PATTERNS) {
    const match = text.match(pattern.re);
    if (!match) continue;
    const index = match.index ?? 0;
    const snippet = text.slice(Math.max(0, index - 80), index + 180).replace(/\s+/g, " ").trim();
    const page = estimatePage(text, index);
    clauses.push({
      id: `h-${clauses.length + 1}`,
      title: pattern.name,
      text: snippet,
      risk: pattern.risk,
      page,
      citation: page ? `Page ${page}` : "Document text",
    });
    fees.push({
      name: pattern.name,
      amount: extractAmount(snippet) || "See clause",
      clause: page ? `Page ${page}` : "Detected in text",
      page,
      why_it_matters: snippet.slice(0, 180),
    });
    score += pattern.risk === "critical" ? 4 : pattern.risk === "high" ? 3 : 1;
  }

  const boxes = extractSignatureBoxes(text);
  const skippable = boxes.filter((box) => box.can_skip).length;
  if (skippable) score += skippable;

  const hidden = fees.reduce((sum, fee) => sum + (fee.annual_inr || 0), 0);
  const verdict = score >= 6 ? "DONT_SIGN_YET" : score >= 3 ? "WATCH_OUT" : "SAFE";
  const risk_level: Severity = score >= 6 ? "critical" : score >= 3 ? "high" : score >= 1 ? "medium" : "low";

  const summary =
    verdict === "SAFE"
      ? "SignSafe did not find the usual hidden-charge patterns in this text. Still read every signature box before you sign."
      : `SignSafe found ${clauses.length} risky pattern${clauses.length === 1 ? "" : "s"} in this document, including fees, bundled products, or signature boxes that deserve a second look.`;

  return {
    verdict,
    risk_level,
    summary,
    hidden_annual_cost_inr: hidden,
    hidden_cost_note: hidden
      ? "Estimated from amounts detected in the document text."
      : "No clear rupee total was found; review the flagged clauses.",
    hidden_fees: fees,
    bundled_products: /demat|trading account|rider|add-on/i.test(text)
      ? [
          {
            name: "Possible bundled product",
            clause: "Detected in document text",
            opt_out: "Ask for optional products to be removed before you sign.",
          },
        ]
      : [],
    signature_boxes: boxes,
    risky_clauses: clauses,
    warnings_for_speech: [
      verdict === "SAFE"
        ? "Read every signature box before you sign."
        : "Do not sign this document until the flagged clauses are explained.",
      clauses[0]?.text.slice(0, 160) || "Ask which pages are optional.",
    ],
    pushback_email: {
      subject: "Please clarify flagged clauses before I sign",
      body: `Hello,\n\nI reviewed this document and need written clarification on the flagged fees, optional products, and signature boxes before I sign.\n\nThank you.`,
    },
    suggested_questions: [
      "Which signature boxes can I skip?",
      "What is the yearly hidden cost?",
      "What should I ask before I sign?",
    ],
  };
}

function extractSignatureBoxes(text: string): SignatureBox[] {
  const boxes: SignatureBox[] = [];
  const re = /signature box\s*(\d+)[^\n]{0,160}/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) && boxes.length < 12) {
    const line = match[0];
    const skip = /optional|trap|skip/i.test(line);
    boxes.push({
      id: `box-${match[1]}`,
      label: line.replace(/\s+/g, " ").slice(0, 80),
      page: estimatePage(text, match.index) || 0,
      required: !skip,
      can_skip: skip,
      action: skip ? "SKIP" : "SIGN",
      warning: skip ? "Marked optional or a trap in the document." : "Likely required.",
    });
  }
  return boxes;
}

function estimatePage(text: string, index: number): number | undefined {
  const before = text.slice(0, index);
  const matches = [...before.matchAll(/page\s+(\d+)/gi)];
  if (!matches.length) return undefined;
  return Number(matches[matches.length - 1][1]);
}

function extractAmount(snippet: string): string | undefined {
  const match = snippet.match(/₹\s?[\d,]+(?:\s*\+\s*GST)?(?:\s*(?:per year|\/yr|per month|per day))?/i);
  return match?.[0];
}
