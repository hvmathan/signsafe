import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { analyzeLocally } from "../src/lib/analyze-local";
import { LANGUAGES } from "../src/lib/languages";
import { DEFAULT_LANGUAGE, isMicDenied } from "../src/lib/mic";
import { buildPipeline } from "../src/lib/pipeline";
import { getSample } from "../src/lib/samples";

const here = dirname(fileURLToPath(import.meta.url));

test("default language is English", () => {
  assert.equal(DEFAULT_LANGUAGE, "en-IN");
  const page = readFileSync(join(here, "../src/app/page.tsx"), "utf8");
  assert.match(page, /useState<LanguageCode>\(DEFAULT_LANGUAGE\)/);
});

test("supports 10 Indian languages plus English", () => {
  assert.equal(LANGUAGES.length, 11);
  assert.equal(LANGUAGES[0]?.code, "en-IN");
});

test("salary kit sample flags demat and hidden cost", () => {
  const sample = getSample("salary-kit");
  assert.ok(sample);
  const { analysis, sampleId } = analyzeLocally(sample.text, sample.filename);
  assert.equal(sampleId, "salary-kit");
  assert.equal(analysis.verdict, "DONT_SIGN_YET");
  assert.equal(analysis.hidden_annual_cost_inr, 1140);
  assert.ok(analysis.signature_boxes.some((box) => box.id === "box-8" && box.can_skip));
});

test("heuristic fallback detects co-pay and room rent", () => {
  const { analysis, sampleId } = analyzeLocally(
    "Clause 4.2 Room-rent is limited to 1% of sum insured.\nClause 6.1 compulsory co-pay of 20%.",
    "custom-policy.txt",
  );
  assert.equal(sampleId, undefined);
  assert.ok(analysis.risky_clauses.some((clause) => /room/i.test(clause.title)));
  assert.ok(analysis.risky_clauses.some((clause) => /co-pay/i.test(clause.title)));
});

test("safe text stays SAFE", () => {
  const { analysis } = analyzeLocally("Grocery receipt. Milk and bread. Paid in cash.", "receipt.txt");
  assert.equal(analysis.verdict, "SAFE");
  assert.equal(analysis.hidden_annual_cost_inr, 0);
});

test("mic denial is recognised for demo fallback", () => {
  assert.equal(isMicDenied({ name: "NotAllowedError", message: "Permission denied" }), true);
  assert.equal(isMicDenied({ name: "TypeError", message: "network" }), false);
});

test("pipeline trace lists Sarvam stages with mode and latency", () => {
  const stages = buildPipeline({
    mode: "demo",
    parseEngine: "sample",
    language: "en-IN",
    elapsed: 40,
    live: false,
  });
  assert.ok(stages.length >= 8);
  assert.ok(stages.every((stage) => stage.mode === "demo" || stage.mode === "skipped"));
  assert.ok(stages.some((stage) => stage.product.includes("105B")));
  assert.ok(stages.some((stage) => stage.latency_ms >= 0));
});

test("TTS default stays on the public Bulbul model", () => {
  const sarvam = readFileSync(join(here, "../src/lib/sarvam.ts"), "utf8");
  assert.match(sarvam, /bulbul:v3/);
});
