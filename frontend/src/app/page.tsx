"use client";

import { FormEvent, useMemo, useState } from "react";
import {
  AnalysisReport,
  DocumentRecord,
  analyzeDocument,
  apiConfigured,
  askVoiceQuestion,
} from "@/lib/api";

const LANGUAGES = [
  { code: "en-IN", label: "English" },
  { code: "hi-IN", label: "Hindi" },
  { code: "ta-IN", label: "Tamil" },
  { code: "te-IN", label: "Telugu" },
  { code: "bn-IN", label: "Bengali" },
  { code: "mr-IN", label: "Marathi" },
  { code: "kn-IN", label: "Kannada" },
  { code: "ml-IN", label: "Malayalam" },
];

const PLACEHOLDER_REPORT: AnalysisReport = {
  risk_level: "high",
  summary:
    "This shell shows the SignSafe report layout. Upload a salary-account kit or policy PDF to replace it with a live analysis.",
  hidden_fees: [
    {
      name: "Demat annual maintenance",
      amount: "Charged yearly after the first year",
      why_it_matters: "Often bundled with a salary account and easy to miss.",
    },
  ],
  bundled_products: [
    {
      name: "Trading / demat account",
      opt_out: "Ask the branch to open the savings account alone.",
    },
  ],
  signature_boxes: [
    {
      label: "Optional demat consent",
      page: 18,
      required: false,
      can_skip: true,
      warning: "Signing this can open a trading account with annual charges.",
    },
  ],
  warnings_for_speech: [
    "Do not sign the demat consent unless you want a trading account.",
  ],
  pushback_email: {
    subject: "Please open a savings account without the bundled demat",
    body: "I want a salary account only. Please remove the trading and demat pages before I sign.",
  },
};

function riskTone(level?: string) {
  switch ((level || "").toLowerCase()) {
    case "critical":
    case "high":
      return "bg-red-100 text-red-800";
    case "medium":
      return "bg-amber-100 text-amber-900";
    default:
      return "bg-emerald-100 text-emerald-800";
  }
}

export default function HomePage() {
  const [file, setFile] = useState<File | null>(null);
  const [language, setLanguage] = useState("hi-IN");
  const [busy, setBusy] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [askError, setAskError] = useState<string | null>(null);
  const [record, setRecord] = useState<DocumentRecord | null>(null);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);

  const report = record?.analysis ?? PLACEHOLDER_REPORT;
  const live = Boolean(record?.analysis);
  const apiReady = apiConfigured();

  const skippable = useMemo(
    () => (report.signature_boxes || []).filter((box) => box.can_skip),
    [report.signature_boxes],
  );

  async function onAnalyze(event: FormEvent) {
    event.preventDefault();
    setUploadError(null);
    setAnswer(null);
    if (!file) {
      setUploadError("Choose a PDF or scan first.");
      return;
    }
    if (!apiReady) {
      setUploadError("Set NEXT_PUBLIC_API_URL to call the SignSafe API.");
      return;
    }
    setBusy(true);
    try {
      const result = await analyzeDocument({ file, language });
      setRecord(result);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Analysis failed");
    } finally {
      setBusy(false);
    }
  }

  async function onAsk(event: FormEvent) {
    event.preventDefault();
    setAskError(null);
    setUploadError(null);
    if (!question.trim()) {
      setAskError("Type a follow-up question first.");
      return;
    }
    if (!record?.document_id) {
      setAskError("Analyse a document before asking a follow-up question.");
      return;
    }
    if (!apiReady) {
      setAskError("Set NEXT_PUBLIC_API_URL to call the SignSafe API.");
      return;
    }
    setBusy(true);
    try {
      const result = await askVoiceQuestion({
        documentId: record.document_id,
        question,
        language,
      });
      setAnswer(result.answer);
    } catch (err) {
      setAskError(err instanceof Error ? err.message : "Question failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-4 py-10 sm:px-6">
      <header className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-leaf">
            SignSafe
          </p>
          <h1 className="mt-2 max-w-2xl text-4xl font-semibold leading-tight">
            Read the fine print before you sign.
          </h1>
          <p className="mt-3 max-w-2xl text-base text-slate-700">
            Upload a bank kit, policy, loan, or lease. SignSafe flags hidden
            charges, bundled products, and signature boxes you can question —
            then explains the risk in your language.
          </p>
        </div>
        <div className={`rounded-full px-4 py-2 text-sm font-medium ${riskTone(report.risk_level)}`}>
          Risk: {report.risk_level || "pending"}
        </div>
      </header>

      <section className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_1fr]">
        <form
          onSubmit={onAnalyze}
          className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm"
        >
          <h2 className="text-lg font-semibold">Upload a document</h2>
          <p className="mt-1 text-sm text-slate-600">
            PDF or scan of an account-opening kit, policy, or agreement.
          </p>

          <label className="mt-5 block text-sm font-medium">Language</label>
          <select
            className="mt-2 w-full rounded-xl border border-stone-300 bg-paper px-3 py-2"
            value={language}
            onChange={(event) => setLanguage(event.target.value)}
          >
            {LANGUAGES.map((item) => (
              <option key={item.code} value={item.code}>
                {item.label}
              </option>
            ))}
          </select>

          <label className="mt-5 flex cursor-pointer flex-col items-center rounded-2xl border border-dashed border-stone-300 bg-paper px-4 py-8 text-center">
            <span className="text-sm font-medium">
              {file ? file.name : "Drop a PDF here or browse"}
            </span>
            <span className="mt-1 text-xs text-slate-500">
              25–30 page kits are the usual case
            </span>
            <input
              className="sr-only"
              type="file"
              accept="application/pdf,image/*"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
          </label>

          <button
            type="submit"
            disabled={busy}
            className="mt-5 w-full rounded-xl bg-ink px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            {busy ? "Working…" : "Analyse document"}
          </button>

          {!apiReady && (
            <p className="mt-3 text-xs text-slate-500">
              API URL is not set. The report panel shows the Day 1 shell until
              the backend is wired.
            </p>
          )}
          {uploadError && <p className="mt-3 text-sm text-red-700">{uploadError}</p>}
        </form>

        <div className="space-y-6">
          <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">Risk report</h2>
              <span className="text-xs uppercase tracking-wide text-slate-500">
                {live ? record?.status : "UI shell"}
              </span>
            </div>
            <p className="mt-3 text-sm leading-6 text-slate-700">{report.summary}</p>

            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <ReportList
                title="Hidden fees"
                items={(report.hidden_fees || []).map(
                  (fee) =>
                    `${fee.name || "Fee"}${fee.amount ? ` — ${fee.amount}` : ""}${
                      fee.why_it_matters ? `. ${fee.why_it_matters}` : ""
                    }`,
                )}
              />
              <ReportList
                title="Bundled products"
                items={(report.bundled_products || []).map(
                  (product) =>
                    `${product.name || "Product"}${
                      product.opt_out ? `. ${product.opt_out}` : ""
                    }`,
                )}
              />
            </div>

            <div className="mt-6">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                Signature boxes
              </h3>
              <ul className="mt-3 space-y-3">
                {(report.signature_boxes || []).map((box, index) => (
                  <li
                    key={`${box.label}-${index}`}
                    className="rounded-2xl bg-paper px-4 py-3 text-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium">{box.label || "Signature"}</span>
                      <span className="text-xs text-slate-500">
                        Page {box.page ?? "—"} ·{" "}
                        {box.can_skip ? "Can question or skip" : "Likely required"}
                      </span>
                    </div>
                    {box.warning && (
                      <p className="mt-1 text-slate-700">{box.warning}</p>
                    )}
                  </li>
                ))}
              </ul>
              {skippable.length > 0 && (
                <p className="mt-3 text-sm text-leaf">
                  {skippable.length} signature box
                  {skippable.length === 1 ? "" : "es"} look optional.
                </p>
              )}
            </div>
          </section>

          <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold">Ask by voice or text</h2>
            <p className="mt-1 text-sm text-slate-600">
              Follow-up questions such as “which signature boxes can I skip?”
            </p>
            <form onSubmit={onAsk} className="mt-4 flex flex-col gap-3 sm:flex-row">
              <input
                className="flex-1 rounded-xl border border-stone-300 px-3 py-2 text-sm"
                placeholder="Which signature boxes can I skip?"
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-saffron px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                Ask SignSafe
              </button>
            </form>
            {askError && <p className="mt-3 text-sm text-red-700">{askError}</p>}
            {answer && (
              <p className="mt-4 rounded-2xl bg-paper px-4 py-3 text-sm leading-6">
                {answer}
              </p>
            )}
            {report.pushback_email?.subject && (
              <div className="mt-5 rounded-2xl border border-stone-200 px-4 py-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Suggested pushback email
                </p>
                <p className="mt-2 text-sm font-medium">
                  {report.pushback_email.subject}
                </p>
                <p className="mt-1 text-sm text-slate-700">
                  {report.pushback_email.body}
                </p>
              </div>
            )}
          </section>
        </div>
      </section>
    </main>
  );
}

function ReportList({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
        {title}
      </h3>
      <ul className="mt-3 space-y-2 text-sm text-slate-700">
        {items.length === 0 && <li>None flagged yet.</li>}
        {items.map((item) => (
          <li key={item} className="rounded-xl bg-paper px-3 py-2">
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}
