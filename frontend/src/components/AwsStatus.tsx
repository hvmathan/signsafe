"use client";

import { useEffect, useRef, useState } from "react";

type Health = {
  reachable: boolean;
  status: number | null;
  latency_ms: number;
  note?: string;
};

export function AwsStatus() {
  const [open, setOpen] = useState(false);
  const [health, setHealth] = useState<Health | null>(null);
  const [busy, setBusy] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    window.addEventListener("mousedown", onPointer);
    return () => window.removeEventListener("mousedown", onPointer);
  }, [open]);

  async function check() {
    setBusy(true);
    try {
      const response = await fetch("/api/backend-health");
      setHealth((await response.json()) as Health);
    } catch {
      setHealth({
        reachable: false,
        status: null,
        latency_ms: 0,
        note: "The health check could not run. The web demo is unaffected.",
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="rounded-full border border-stone-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700"
      >
        AWS Mumbai Serverless
      </button>
      {open && (
        <div className="fixed bottom-4 left-4 z-50 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-stone-200 bg-white p-4 text-sm shadow-lg">
          <p className="font-semibold">signsafe-backend · ap-south-1</p>
          <p className="mt-1 text-xs leading-5 text-slate-600">
            API Gateway, three Lambdas, S3, DynamoDB, and SQS. This drawer is read-only and does not show secrets.
          </p>
          <p className="mt-2 break-all text-xs text-slate-500">
            https://9jar5g3v43.execute-api.ap-south-1.amazonaws.com/Prod
          </p>
          <button
            type="button"
            onClick={() => void check()}
            className="mt-3 rounded-xl bg-ink px-3 py-1.5 text-xs font-semibold text-white"
          >
            {busy ? "Checking…" : "Check connectivity"}
          </button>
          {health && (
            <p className="mt-2 text-xs text-slate-700">
              {health.reachable
                ? `Reachable · HTTP ${health.status} · ${health.latency_ms} ms`
                : health.note || "Not reachable from this check. The web demo still works."}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
