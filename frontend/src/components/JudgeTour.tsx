"use client";

const STEPS = [
  {
    title: "Scan a sample kit",
    body: "Start with the salary-account kit. SignSafe reads the fine print and builds the risk report.",
  },
  {
    title: "Read the verdict",
    body: "The report opens with DON'T SIGN YET and the hidden yearly cost in rupees.",
  },
  {
    title: "Mark what you will refuse",
    body: "Open a flagged clause, then tick the push-back checklist. The ₹ Saved counter updates as you go.",
  },
  {
    title: "Check the second opinion",
    body: "Token Factory audits the same clauses and shows where the two reads agree.",
  },
  {
    title: "Compare the verbal promise",
    body: "Load the sample bank promise and see which spoken assurances contradict the written kit.",
  },
  {
    title: "Hear the warning",
    body: "Switch to another Indian language and play the spoken warning.",
  },
  {
    title: "Copy the pushback",
    body: "Use the draft email or message before anyone asks you to sign.",
  },
];

export function JudgeTour({
  step,
  onNext,
  onClose,
}: {
  step: number;
  onNext: () => void;
  onClose: () => void;
}) {
  const current = STEPS[step];
  if (!current) return null;
  return (
    <div className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-xl rounded-3xl border border-stone-200 bg-white p-4 shadow-xl sm:inset-x-auto sm:right-6">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-saffron">
        Judge Demo (60s) · Step {step + 1} of {STEPS.length}
      </p>
      <h2 className="mt-2 text-lg font-semibold">{current.title}</h2>
      <p className="mt-1 text-sm leading-6 text-slate-700">{current.body}</p>
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" onClick={onClose} className="rounded-xl px-3 py-2 text-sm font-semibold text-slate-600">
          Dismiss
        </button>
        <button
          type="button"
          onClick={onNext}
          className="rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-white"
        >
          {step === STEPS.length - 1 ? "Finish" : "Next"}
        </button>
      </div>
    </div>
  );
}

export const JUDGE_TOUR_STEPS = STEPS.length;
