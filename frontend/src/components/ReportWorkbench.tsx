"use client";

import { useMemo, useState } from "react";
import type { AnalysisReport, PipelineStage } from "@/lib/types";

type SaveItem = {
  id: string;
  label: string;
  amount: number;
  detail: string;
};

function severityClass(risk?: string) {
  switch ((risk || "").toLowerCase()) {
    case "critical":
      return "bg-red-100 text-red-800";
    case "high":
      return "bg-orange-100 text-orange-900";
    case "medium":
      return "bg-amber-100 text-amber-900";
    default:
      return "bg-emerald-100 text-emerald-800";
  }
}

function highlightNeedles(report: AnalysisReport): { id: string; needle: string; risk: string }[] {
  return report.risky_clauses.map((clause) => {
    const clauseNo = clause.citation.match(/Clause\s+[\d.]+/i)?.[0];
    return {
      id: clause.id,
      needle: clauseNo || clause.title,
      risk: clause.risk,
    };
  });
}

export function ReportWorkbench({
  report,
  documentText,
  pipeline,
}: {
  report: AnalysisReport;
  documentText: string;
  pipeline: PipelineStage[];
}) {
  const items = useMemo<SaveItem[]>(() => {
    const fees = report.hidden_fees.map((fee, index) => ({
      id: `fee-${index}`,
      label: fee.name,
      amount: fee.annual_inr || 0,
      detail: `${fee.amount}${fee.page ? ` · page ${fee.page}` : ""}`,
    }));
    const boxes = report.signature_boxes
      .filter((box) => box.can_skip)
      .map((box) => ({
        id: box.id,
        label: `Skip: ${box.label}`,
        amount: 0,
        detail: `Page ${box.page}. ${box.warning}`,
      }));
    return [...fees, ...boxes];
  }, [report]);

  const [checked, setChecked] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(items.map((item) => [item.id, !/debit card/i.test(item.label)])),
  );
  const [activeClause, setActiveClause] = useState<string | null>(report.risky_clauses[0]?.id ?? null);
  const [showDoc, setShowDoc] = useState(true);
  const [showPipeline, setShowPipeline] = useState(false);

  const saved = items.reduce((sum, item) => sum + (checked[item.id] ? item.amount : 0), 0);
  const listed = items.reduce((sum, item) => sum + item.amount, 0);
  const total = report.hidden_annual_cost_inr || listed;
  const refused = items.filter((item) => checked[item.id]).length;
  const meter = items.length ? Math.round((refused / items.length) * 100) : 0;

  function jumpToClause(id: string) {
    setActiveClause(id);
    setShowDoc(true);
    window.setTimeout(() => {
      document.getElementById(`clause-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 40);
  }

  const needles = highlightNeedles(report);
  const parts = splitHighlighted(documentText, needles);

  return (
    <div className="mt-6 space-y-6">
      <div
        id="savings-counter"
        className="rounded-3xl bg-ink px-5 py-4 text-white"
      >
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-200">
          ₹ saved if you push back
        </p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
          <p className="text-3xl font-semibold">₹{saved.toLocaleString("en-IN")}</p>
          <p className="text-sm text-stone-200">
            Report estimate ≈ ₹{total.toLocaleString("en-IN")}. Checklist fees add up separately when GST or claim-time costs differ.
          </p>
        </div>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/15">
          <div className="h-full rounded-full bg-amber-300 transition-all" style={{ width: `${meter}%` }} />
        </div>
        <p className="mt-2 text-xs text-stone-300">
          Risk-reduction meter: {refused} of {items.length} optional traps marked to refuse.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Push-back checklist
          </h3>
          <ul className="mt-3 space-y-2">
            {items.map((item) => (
              <li key={item.id}>
                <label className="flex cursor-pointer gap-3 rounded-2xl border border-stone-200 px-3 py-3 text-sm transition hover:border-saffron/40">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={Boolean(checked[item.id])}
                    onChange={(event) =>
                      setChecked((current) => ({ ...current, [item.id]: event.target.checked }))
                    }
                  />
                  <span>
                    <span className={`font-medium ${checked[item.id] ? "line-through decoration-red-400" : ""}`}>
                      {item.label}
                    </span>
                    <span className="mt-1 block text-slate-600">{item.detail}</span>
                    {item.amount > 0 && (
                      <span className="mt-1 block text-xs font-semibold text-leaf">
                        ₹{item.amount.toLocaleString("en-IN")} / year
                      </span>
                    )}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              Flagged clauses
            </h3>
            <button
              type="button"
              className="text-xs font-semibold text-leaf"
              onClick={() => setShowDoc((value) => !value)}
            >
              {showDoc ? "Hide document" : "Show document"}
            </button>
          </div>
          <ul className="mt-3 space-y-2">
            {report.risky_clauses.map((clause) => (
              <li key={clause.id}>
                <button
                  type="button"
                  onClick={() => jumpToClause(clause.id)}
                  className={`w-full rounded-2xl px-4 py-3 text-left text-sm transition ${
                    activeClause === clause.id ? "bg-amber-50 ring-2 ring-saffron/40" : "bg-paper"
                  }`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-medium">{clause.title}</span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${severityClass(clause.risk)}`}>
                      {clause.risk}
                    </span>
                  </span>
                  <span className="mt-1 block text-xs font-medium text-leaf">{clause.citation}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {showDoc && (
        <div id="document-highlights" className="rounded-2xl border border-stone-200 bg-paper p-4">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Scanned document
          </h3>
          <div className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap text-sm leading-6 text-slate-800">
            {parts.map((part, index) =>
              part.clauseId ? (
                <mark
                  key={`${part.clauseId}-${index}`}
                  id={`clause-${part.clauseId}`}
                  className={`rounded px-0.5 ${
                    activeClause === part.clauseId ? "bg-amber-300" : "bg-amber-100"
                  }`}
                >
                  {part.text}
                </mark>
              ) : (
                <span key={`plain-${index}`}>{part.text}</span>
              ),
            )}
          </div>
        </div>
      )}

      <div id="pipeline-trace" className="rounded-2xl border border-stone-200">
        <button
          type="button"
          className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold"
          onClick={() => setShowPipeline((value) => !value)}
        >
          Under the Hood: Sarvam AI Pipeline
          <span className="text-xs font-medium text-slate-500">{showPipeline ? "Hide" : "Show"}</span>
        </button>
        {showPipeline && (
          <ul className="space-y-2 border-t border-stone-200 px-4 py-3">
            {pipeline.map((stage) => (
              <li key={stage.id} className="rounded-xl bg-paper px-3 py-2 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">
                    {stage.name} · {stage.product}
                  </span>
                  <span className="text-xs uppercase tracking-wide text-slate-500">
                    {stage.mode} · {stage.latency_ms} ms
                  </span>
                </div>
                <p className="mt-1 text-slate-600">{stage.detail}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function splitHighlighted(
  text: string,
  needles: { id: string; needle: string; risk: string }[],
): { text: string; clauseId?: string }[] {
  if (!text) return [{ text: "No document text was extracted." }];
  const hits: { start: number; end: number; id: string }[] = [];
  for (const item of needles) {
    const index = text.toLowerCase().indexOf(item.needle.toLowerCase());
    if (index >= 0) {
      const lineEnd = text.indexOf("\n", index);
      const end = lineEnd === -1 ? Math.min(text.length, index + 180) : Math.min(lineEnd, index + 220);
      hits.push({ start: index, end, id: item.id });
    }
  }
  hits.sort((a, b) => a.start - b.start);
  const parts: { text: string; clauseId?: string }[] = [];
  let cursor = 0;
  for (const hit of hits) {
    if (hit.start < cursor) continue;
    if (hit.start > cursor) parts.push({ text: text.slice(cursor, hit.start) });
    parts.push({ text: text.slice(hit.start, hit.end), clauseId: hit.id });
    cursor = hit.end;
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor) });
  return parts;
}
