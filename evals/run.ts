import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { analyzeLocally } from "../frontend/src/lib/analyze-local";
import { getSample } from "../frontend/src/lib/samples";
import type { AnalysisReport } from "../frontend/src/lib/types";

type Trap = { id: string; keywords: string[] };
type Doc = {
  id: string;
  kind: "sample" | "text";
  sample_id?: string;
  text?: string;
  text_from_sample?: string;
  expected_verdict?: string;
  expected_verdict_any?: string[];
  expected_hidden_inr?: number;
  traps: Trap[];
  false_alarm_if_risky?: boolean;
};

const here = dirname(fileURLToPath(import.meta.url));
const truth = JSON.parse(readFileSync(join(here, "ground-truth.json"), "utf8")) as { documents: Doc[] };

function haystack(report: AnalysisReport): string {
  return JSON.stringify(report).toLowerCase();
}

function detected(report: AnalysisReport, trap: Trap): boolean {
  const text = haystack(report);
  return trap.keywords.some((keyword) => text.includes(keyword.toLowerCase()));
}

let trapsTotal = 0;
let trapsDetected = 0;
let trapsMissed = 0;
let falseAlarms = 0;
let verdictHits = 0;
let rupeeAbsError = 0;
let rupeeCases = 0;
const rows: string[] = [];

for (const doc of truth.documents) {
  const sample = doc.sample_id || doc.text_from_sample ? getSample(doc.sample_id || doc.text_from_sample) : undefined;
  const text = doc.text || sample?.text || "";
  const filename = sample?.filename || `${doc.id}.txt`;
  const { analysis } = analyzeLocally(text, filename);

  const missed: string[] = [];
  for (const trap of doc.traps) {
    trapsTotal += 1;
    if (detected(analysis, trap)) trapsDetected += 1;
    else {
      trapsMissed += 1;
      missed.push(trap.id);
    }
  }

  if (doc.false_alarm_if_risky && analysis.verdict !== "SAFE") falseAlarms += 1;
  if (doc.false_alarm_if_risky && analysis.risky_clauses.length > 0) falseAlarms += analysis.risky_clauses.length;

  const verdictOk = doc.expected_verdict
    ? analysis.verdict === doc.expected_verdict
    : (doc.expected_verdict_any || []).includes(analysis.verdict);
  if (verdictOk) verdictHits += 1;

  if (typeof doc.expected_hidden_inr === "number") {
    rupeeCases += 1;
    rupeeAbsError += Math.abs(analysis.hidden_annual_cost_inr - doc.expected_hidden_inr);
  }

  rows.push(
    `${doc.id}: verdict=${analysis.verdict} hidden=₹${analysis.hidden_annual_cost_inr} missed=${missed.join(",") || "none"}`,
  );
}

const summary = {
  documents: truth.documents.length,
  traps_total: trapsTotal,
  traps_detected: trapsDetected,
  traps_missed: trapsMissed,
  false_alarms: falseAlarms,
  verdict_hits: verdictHits,
  verdict_accuracy: Number((verdictHits / truth.documents.length).toFixed(3)),
  trap_recall: trapsTotal ? Number((trapsDetected / trapsTotal).toFixed(3)) : 1,
  rupee_cases: rupeeCases,
  rupee_mean_abs_error: rupeeCases ? Number((rupeeAbsError / rupeeCases).toFixed(2)) : 0,
  rows,
};

const output = [
  "SignSafe eval",
  `documents: ${summary.documents}`,
  `traps detected: ${summary.traps_detected}/${summary.traps_total}`,
  `traps missed: ${summary.traps_missed}`,
  `false alarms: ${summary.false_alarms}`,
  `verdict accuracy: ${summary.verdict_hits}/${summary.documents} (${summary.verdict_accuracy})`,
  `trap recall: ${summary.trap_recall}`,
  `₹ exposure mean abs error: ${summary.rupee_mean_abs_error} across ${summary.rupee_cases} labelled documents`,
  ...rows,
  "",
].join("\n");

writeFileSync(join(here, "results.json"), `${JSON.stringify(summary, null, 2)}\n`);
writeFileSync(join(here, "results.txt"), output);
process.stdout.write(output);
