import { localizeReport } from "./demo-i18n";
import { LANGUAGES, type LanguageCode } from "./languages";
import type {
  AnalysisReport,
  DictateComparison,
  DubbedWarning,
  ReviewerResult,
  SampleId,
  SecondOpinion,
} from "./types";

export const SAMPLE_VOICE_NOTES: Record<
  SampleId,
  { label: string; spoken: string }
> = {
  "salary-kit": {
    label: "Sample bank promise",
    spoken:
      "The branch manager said this salary account has zero AMC, I do not need a Demat account, SMS alerts are free, and I can cancel any add-on anytime.",
  },
  "health-renewal": {
    label: "Sample insurer promise",
    spoken:
      "The agent said there is no co-pay, room rent is fully covered with no sub-limit, and last year's waiting periods will continue without a restart.",
  },
  "bengaluru-rent": {
    label: "Sample landlord promise",
    spoken:
      "The broker said rent stays forty-two thousand, painting is charged only if the flat is damaged, and notice is one month for both owner and tenant.",
  },
};

export const SAMPLE_SECOND_OPINIONS: Record<SampleId, SecondOpinion> = {
  "salary-kit": {
    model: "glm5.3-flash",
    model_label: "GLM-5.3 Flash (Token Factory)",
    summary:
      "Sarvam 105B and the Token Factory open-weight model both flag the bundled Demat / trading consent, ₹750 AMC, paid SMS alerts, and the auto-debit box. The open-weight pass also flags the year-2 debit-card fee and the 1% auto-sweep penalty.",
    agreements: [
      {
        topic: "Bundled Demat and trading account",
        sarvam_105b: "Pages 14–19 open investment accounts that salary credit does not need.",
        token_factory: "Demat and trading consents are optional add-ons presented beside the salary kit.",
        status: "agree",
      },
      {
        topic: "Demat AMC ₹750 + GST",
        sarvam_105b: "AMC is charged even with zero holdings.",
        token_factory: "Unused Demat still attracts ₹750 yearly AMC.",
        status: "agree",
      },
      {
        topic: "Paid SMS alerts",
        sarvam_105b: "₹20 + GST per month, pre-ticked, renews unless cancelled in writing.",
        token_factory: "SMS alerts are a paid add-on; email alerts stay free.",
        status: "agree",
      },
      {
        topic: "Auto-debit of AMC, SMS and brokerage",
        sarvam_105b: "Signature box 10 lets the bank pull charges from salary.",
        token_factory: "Standing instruction can debit investment and alert fees from the salary account.",
        status: "agree",
      },
    ],
    additional_flags: [
      {
        title: "Debit card fee from year 2",
        detail: "Clause 6.3 charges ₹199 + GST from year 2. The card is optional for salary credit.",
        risk: "medium",
      },
      {
        title: "Auto-sweep premature closure penalty",
        detail: "Clause 9.3 can sweep balances above ₹25,000 into a 180-day FD with a 1% premature-closure penalty.",
        risk: "medium",
      },
    ],
  },
  "health-renewal": {
    model: "glm5.3-flash",
    model_label: "GLM-5.3 Flash (Token Factory)",
    summary:
      "Both models agree the renewal hides a room-rent cap, proportionate deduction, 20% co-pay, and a 36-month pre-existing wait. Token Factory also flags that paying the premium accepts the revised wordings.",
    agreements: [
      {
        topic: "Room-rent sub-limit",
        sarvam_105b: "Room rent capped at 1% of sum insured (₹5,000/day) with proportionate deduction.",
        token_factory: "A costlier room cuts surgeon, OT and related charges in the same ratio.",
        status: "agree",
      },
      {
        topic: "20% co-pay",
        sarvam_105b: "Compulsory 20% co-pay from age 46 and for non-network hospitals.",
        token_factory: "The co-pay is new on this renewal and applies to every admissible claim.",
        status: "agree",
      },
      {
        topic: "36-month pre-existing wait",
        sarvam_105b: "PED covered only after 36 months; wait restarts if sum insured rises.",
        token_factory: "Waiting-period continuity is not promised in the renewal invitation.",
        status: "agree",
      },
    ],
    additional_flags: [
      {
        title: "Premium payment accepts revised wordings",
        detail: "Signing or paying the renewal invitation on page 1 accepts the tighter limits unless changes are confirmed in writing first.",
        risk: "high",
      },
    ],
  },
  "bengaluru-rent": {
    model: "glm5.3-flash",
    model_label: "GLM-5.3 Flash (Token Factory)",
    summary:
      "Both models flag the 10% auto-escalation, one-month painting deduction, and asymmetric notice. Token Factory also notes the tenant signs only after those clauses are rewritten.",
    agreements: [
      {
        topic: "10% automatic rent escalation",
        sarvam_105b: "Rent rises 10% on continuation without a fresh negotiation.",
        token_factory: "The hike applies even while a renewal is still being discussed.",
        status: "agree",
      },
      {
        topic: "One-month painting deduction",
        sarvam_105b: "₹42,000 withheld from the deposit regardless of flat condition.",
        token_factory: "Painting is an automatic exit charge, not an actual-cost repair.",
        status: "agree",
      },
      {
        topic: "Asymmetric notice period",
        sarvam_105b: "Tenant gives 2 months; owner may terminate with 1 month.",
        token_factory: "Notice is longer for the tenant than for the owner.",
        status: "agree",
      },
    ],
    additional_flags: [
      {
        title: "Sign only after rewrite",
        detail: "The lease signature on page 12 should wait until escalation, painting, and notice are revised in the draft.",
        risk: "medium",
      },
    ],
  },
};

export const SAMPLE_DICTATE: Record<SampleId, DictateComparison> = {
  "salary-kit": {
    mode: "demo",
    transcript: SAMPLE_VOICE_NOTES["salary-kit"].spoken,
    finished_text: SAMPLE_VOICE_NOTES["salary-kit"].spoken,
    structured_promises: [
      "Zero AMC on the salary account",
      "No Demat account required",
      "SMS alerts are free",
      "Any add-on can be cancelled anytime",
    ],
    matches: [
      {
        promise: "Salary credit itself does not need extra products",
        clause: "Page 14, Clause 14.6",
        note: "The kit itself says salary opening is not conditional on investment accounts.",
      },
    ],
    contradictions: [
      {
        promise: "Zero AMC",
        clause: "Page 15, Clause 15.2",
        note: "Demat AMC is ₹750 + GST per year, even with zero holdings.",
      },
      {
        promise: "No Demat account",
        clause: "Page 14, Clause 14.1",
        note: "Signing the demat / trading consent opens Horizon Securities accounts.",
      },
      {
        promise: "SMS alerts are free",
        clause: "Page 8, Clause 8.2",
        note: "SMS alerts cost ₹20 + GST per month and are pre-ticked.",
      },
      {
        promise: "Cancel anytime",
        clause: "Page 8, Clause 8.2 and Page 19, Clause 19.2",
        note: "SMS renews unless cancelled in writing, and charges can be auto-debited from salary.",
      },
    ],
    note: "Interactive Demo Mode uses a pre-computed Dictate transcript. Unlock Live Sarvam Mode to transcribe a real voice note.",
  },
  "health-renewal": {
    mode: "demo",
    transcript: SAMPLE_VOICE_NOTES["health-renewal"].spoken,
    finished_text: SAMPLE_VOICE_NOTES["health-renewal"].spoken,
    structured_promises: [
      "No co-pay",
      "Room rent fully covered",
      "Waiting periods continue from last year",
    ],
    matches: [],
    contradictions: [
      {
        promise: "No co-pay",
        clause: "Page 6, Clause 6.1",
        note: "A compulsory 20% co-pay applies from age 46 and at non-network hospitals.",
      },
      {
        promise: "Room rent fully covered",
        clause: "Page 4, Clause 4.2 and 4.3",
        note: "Room rent is capped at 1% of sum insured, with proportionate deduction on the rest of the bill.",
      },
      {
        promise: "Waiting periods continue",
        clause: "Page 7, Clause 7.3 and 7.6",
        note: "Pre-existing disease wait is 36 months and can restart if the sum insured increases.",
      },
    ],
    note: "Interactive Demo Mode uses a pre-computed Dictate transcript. Unlock Live Sarvam Mode to transcribe a real voice note.",
  },
  "bengaluru-rent": {
    mode: "demo",
    transcript: SAMPLE_VOICE_NOTES["bengaluru-rent"].spoken,
    finished_text: SAMPLE_VOICE_NOTES["bengaluru-rent"].spoken,
    structured_promises: [
      "Rent stays ₹42,000",
      "Painting charged only if the flat is damaged",
      "One month notice for both sides",
    ],
    matches: [],
    contradictions: [
      {
        promise: "Rent stays ₹42,000",
        clause: "Page 3, Clause 3.2 and 3.3",
        note: "Rent auto-increases 10% on continuation.",
      },
      {
        promise: "Painting only if damaged",
        clause: "Page 5, Clause 5.3",
        note: "One month's rent is deducted for painting regardless of actual condition.",
      },
      {
        promise: "One month notice both sides",
        clause: "Page 6, Clause 6.1 and 6.2",
        note: "Tenant must give 2 months; owner may terminate with 1 month.",
      },
    ],
    note: "Interactive Demo Mode uses a pre-computed Dictate transcript. Unlock Live Sarvam Mode to transcribe a real voice note.",
  },
};

export const SAMPLE_REVIEWERS: Record<SampleId, ReviewerResult> = {
  "salary-kit": {
    mode: "demo",
    agent: "SignSafe Reviewer & Pushback Drafter",
    norms_checked: [
      {
        norm: "RBI fair-practices: optional products cannot be forced with a salary account",
        finding: "Clause 14.6 already says salary opening is not conditional on Demat. Boxes 8–10 can be skipped.",
      },
      {
        norm: "Clear disclosure of annual maintenance and paid alerts",
        finding: "₹750 Demat AMC and ₹20/month SMS are buried on pages 15 and 8, not on the salary-account cover.",
      },
      {
        norm: "Standing instructions need explicit, product-specific consent",
        finding: "Box 10 auto-debits AMC, SMS and brokerage from salary. Ask for that mandate to be removed.",
      },
    ],
    steps: [
      { title: "Read the flagged boxes", detail: "Skip SMS, Demat, trading, and auto-debit. Sign savings terms and KYC only." },
      { title: "Check RBI bundling norms", detail: "A salary account for pay credit does not require a brokerage relationship." },
      { title: "Draft the branch note", detail: "Ask the manager to remove pages 14–19 and confirm in writing before you sign." },
    ],
    pushback_email: {
      subject: "Please open only the salary savings account — remove demat pages",
      body: "Hello,\n\nI came to the branch to open a salary savings account for pay credit. Please remove pages 14–19 (Demat and Trading account) and the paid SMS / auto-debit consents before I sign.\n\nI will sign the savings-account terms and KYC only. I do not want a demat account, trading account, ₹750 annual maintenance charge, or monthly SMS fees.\n\nPlease confirm in writing that the salary account will be opened without these bundled products.\n\nThank you.",
    },
    note: "Interactive Demo Mode shows a pre-computed reviewer pass. Unlock Live Sarvam Mode to run the Managed Agents workflow.",
  },
  "health-renewal": {
    mode: "demo",
    agent: "SignSafe Reviewer & Pushback Drafter",
    norms_checked: [
      {
        norm: "IRDAI: renewal changes to co-pay, room rent, or waiting periods must be clearly disclosed",
        finding: "The 20% co-pay and 1% room-rent cap are in the wordings, not in a plain renewal summary.",
      },
      {
        norm: "Proportionate deduction can sharply raise out-of-pocket cost",
        finding: "A costlier room reduces the entire associated hospital bill, not just the room line.",
      },
      {
        norm: "Continuity of waiting periods on renewal",
        finding: "Ask the insurer to confirm PED continuity in writing before paying.",
      },
    ],
    steps: [
      { title: "Compare last year's schedule", detail: "Check whether co-pay and room-rent limits are new on this renewal." },
      { title: "Check IRDAI disclosure", detail: "Ask for a written buy-back or waiver before paying the premium." },
      { title: "Draft the insurer note", detail: "Do not pay until room-rent, co-pay, and waiting-period continuity are confirmed." },
    ],
    pushback_email: {
      subject: "Please confirm room-rent, co-pay and waiting-period terms before I renew",
      body: "Hello,\n\nBefore I pay the renewal premium on policy SHI/FF/2026/883201, please confirm in writing:\n1. Whether the 1% room-rent sub-limit and proportionate deduction can be waived or bought back.\n2. Whether the 20% co-pay on page 6 can be removed.\n3. That waiting-period continuity from the previous year is preserved.\n\nI will renew only after these points are confirmed.\n\nThank you.",
    },
    note: "Interactive Demo Mode shows a pre-computed reviewer pass. Unlock Live Sarvam Mode to run the Managed Agents workflow.",
  },
  "bengaluru-rent": {
    mode: "demo",
    agent: "SignSafe Reviewer & Pushback Drafter",
    norms_checked: [
      {
        norm: "State rent practice: escalation should be mutually agreed, not silent",
        finding: "Clause 3.2–3.3 auto-raises rent 10% even while renewal is under discussion.",
      },
      {
        norm: "Deposit deductions should match actual damage or agreed cost",
        finding: "Clause 5.3 withholds one month's rent for painting regardless of condition.",
      },
      {
        norm: "Notice periods should be even-handed",
        finding: "Tenant owes 2 months' notice; owner may leave with 1 month.",
      },
    ],
    steps: [
      { title: "Mark the three rewrite points", detail: "Escalation, painting, and notice are the clauses to change before signing." },
      { title: "Check local rental practice", detail: "Ask for actual-condition painting and equal notice." },
      { title: "Draft the landlord note", detail: "Say you can sign once the three clauses are updated." },
    ],
    pushback_email: {
      subject: "Request to revise escalation, painting deduction, and notice period",
      body: "Hello,\n\nI am ready to take the Indiranagar flat, but I cannot sign the current draft. Please revise:\n1. Escalation capped at 5%, or only by mutual written agreement.\n2. Painting charges based on actual condition, not an automatic one-month deduction.\n3. Notice period of 1 month for both owner and tenant.\n\nOnce these clauses are updated, I can sign and pay the deposit.\n\nThank you.",
    },
    note: "Interactive Demo Mode shows a pre-computed reviewer pass. Unlock Live Sarvam Mode to run the Managed Agents workflow.",
  },
};

export function demoSecondOpinion(analysis: AnalysisReport, sampleId?: SampleId): SecondOpinion {
  if (sampleId && SAMPLE_SECOND_OPINIONS[sampleId]) {
    return structuredClone(SAMPLE_SECOND_OPINIONS[sampleId]);
  }
  const agreements = [
    ...analysis.hidden_fees.slice(0, 3).map((fee) => ({
      topic: fee.name,
      sarvam_105b: `${fee.amount}. ${fee.why_it_matters}`,
      token_factory: `Open-weight pass also flags ${fee.name} (${fee.clause}).`,
      status: "agree" as const,
    })),
    ...analysis.bundled_products.slice(0, 2).map((product) => ({
      topic: product.name,
      sarvam_105b: product.opt_out,
      token_factory: `Bundled product noted at ${product.clause}.`,
      status: "agree" as const,
    })),
  ];
  return {
    model: "demo-heuristic",
    model_label: "Token Factory demo pass",
    summary: agreements.length
      ? "Demo Mode cross-checks the local scan against a pre-computed Token Factory-style second opinion."
      : "Demo Mode did not find a fee or bundled product for the second-opinion pass to confirm.",
    agreements,
    additional_flags: analysis.risky_clauses.slice(0, 2).map((clause) => ({
      title: clause.title,
      detail: clause.text,
      risk: clause.risk,
    })),
  };
}

export function demoDictateComparison(
  analysis: AnalysisReport,
  sampleId: SampleId | undefined,
  spoken?: string,
): DictateComparison {
  if (sampleId && SAMPLE_DICTATE[sampleId] && !spoken) {
    return structuredClone(SAMPLE_DICTATE[sampleId]);
  }
  const text = (spoken || (sampleId ? SAMPLE_VOICE_NOTES[sampleId].spoken : "")).trim();
  return compareSpokenPromises(text, analysis, "demo");
}

export function demoReviewer(analysis: AnalysisReport, sampleId?: SampleId): ReviewerResult {
  if (sampleId && SAMPLE_REVIEWERS[sampleId]) {
    return structuredClone(SAMPLE_REVIEWERS[sampleId]);
  }
  return {
    mode: "demo",
    agent: "SignSafe Reviewer & Pushback Drafter",
    norms_checked: [
      {
        norm: "Consumer-protection: optional fees and add-ons should be skippable",
        finding: analysis.summary,
      },
    ],
    steps: [
      { title: "Review flagged clauses", detail: analysis.risky_clauses[0]?.title || "Read the risk report." },
      { title: "Check skippable boxes", detail: `${analysis.signature_boxes.filter((box) => box.can_skip).length} boxes can be questioned.` },
      { title: "Draft pushback", detail: "Copy the note and ask for optional fees to be removed before signing." },
    ],
    pushback_email: analysis.pushback_email,
    note: "Interactive Demo Mode shows a local reviewer draft. Unlock Live Sarvam Mode for the Managed Agents workflow.",
  };
}

export function demoDubbedWarnings(
  analysis: AnalysisReport,
  sampleId?: SampleId,
): DubbedWarning[] {
  return LANGUAGES.map((language) => {
    const localized = localizeReport(analysis, language.code, sampleId);
    return {
      language: language.code,
      text: localized.warnings_for_speech.join(" "),
      audio_url: null,
    };
  });
}

export function compareSpokenPromises(
  spoken: string,
  analysis: AnalysisReport,
  mode: "demo" | "live",
): DictateComparison {
  const promises = splitPromises(spoken);
  const haystack = [
    analysis.summary,
    ...analysis.hidden_fees.map((fee) => `${fee.name} ${fee.amount} ${fee.clause} ${fee.why_it_matters}`),
    ...analysis.bundled_products.map((product) => `${product.name} ${product.clause} ${product.opt_out}`),
    ...analysis.risky_clauses.map((clause) => `${clause.title} ${clause.text} ${clause.citation}`),
  ]
    .join(" \n ")
    .toLowerCase();

  const matches: DictateComparison["matches"] = [];
  const contradictions: DictateComparison["contradictions"] = [];

  for (const promise of promises) {
    const lower = promise.toLowerCase();
    const contradiction = findContradiction(lower, analysis, haystack);
    if (contradiction) {
      contradictions.push({ promise, ...contradiction });
      continue;
    }
    const match = findMatch(lower, analysis);
    if (match) matches.push({ promise, ...match });
    else {
      contradictions.push({
        promise,
        clause: analysis.risky_clauses[0]?.citation || "Scanned contract",
        note: "The written fine print does not clearly confirm this spoken promise.",
      });
    }
  }

  return {
    mode,
    transcript: spoken,
    finished_text: spoken,
    structured_promises: promises,
    matches,
    contradictions,
  };
}

function splitPromises(spoken: string): string[] {
  return spoken
    .split(/[,.;]| and | तथा | और /i)
    .map((part) => part.replace(/^(the )?(branch manager|agent|broker|insurer|landlord) said /i, "").trim())
    .filter((part) => part.length > 8)
    .slice(0, 8);
}

function findContradiction(
  promise: string,
  analysis: AnalysisReport,
  haystack: string,
): { clause: string; note: string } | null {
  const checks: { re: RegExp; test: RegExp; note: string }[] = [
    { re: /zero amc|no amc|amc free|without amc/, test: /amc|annual maintenance/, note: "The contract still charges Demat AMC." },
    { re: /no demat|without demat|don't need.*demat|do not need.*demat/, test: /demat|trading account/, note: "The kit still bundles a Demat / trading account." },
    { re: /sms.*free|free sms/, test: /sms alert/, note: "SMS alerts are a paid add-on in the fine print." },
    { re: /no co-?pay|without co-?pay|zero co-?pay/, test: /co-?pay/, note: "The policy still has a co-pay clause." },
    { re: /room rent.*(full|cover|no sub)/, test: /room[- ]rent/, note: "Room rent is capped in the written policy." },
    { re: /rent stays|no (hike|escalat)|same rent/, test: /escalat|10%/, note: "The lease still auto-raises rent." },
    { re: /painting.*(only|if damaged|actual)/, test: /painting/, note: "Painting is an automatic deduction in the lease." },
    { re: /one month notice|equal notice|both.*(owner|tenant)/, test: /notice/, note: "Notice periods in the lease are not equal." },
    { re: /cancel anytime|free cancellation/, test: /cancel|renew|auto-debit/, note: "Paid add-ons renew unless cancelled in writing." },
  ];
  for (const check of checks) {
    if (check.re.test(promise) && check.test.test(haystack)) {
      const clause =
        analysis.risky_clauses.find((item) => check.test.test(`${item.title} ${item.text}`.toLowerCase()))
          ?.citation ||
        analysis.hidden_fees.find((fee) => check.test.test(`${fee.name} ${fee.clause}`.toLowerCase()))?.clause ||
        "Scanned contract";
      return { clause, note: check.note };
    }
  }
  return null;
}

function findMatch(
  promise: string,
  analysis: AnalysisReport,
): { clause: string; note: string } | null {
  if (/salary|pay credit|savings/.test(promise) && /salary|savings/.test(analysis.summary.toLowerCase())) {
    return {
      clause: analysis.signature_boxes.find((box) => !box.can_skip)?.label || "Required signature boxes",
      note: "The written kit still needs the core account / KYC signatures.",
    };
  }
  return null;
}

export function localizedStudioPreview(
  analysis: AnalysisReport,
  language: LanguageCode,
  sampleId?: SampleId,
): string {
  return localizeReport(analysis, language, sampleId).warnings_for_speech.join(" ");
}
