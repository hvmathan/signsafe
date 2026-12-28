"use client";

import { FormEvent, useRef, useState } from "react";
import {
  compareVerbalPromise,
  runContentStudio,
  runReviewer,
  startVoiceSession,
} from "@/lib/api";
import { SAMPLE_VOICE_NOTES } from "@/lib/demo-suite";
import { LANGUAGES, type LanguageCode } from "@/lib/languages";
import { isMicDenied } from "@/lib/mic";
import type {
  AnalyzeResponse,
  DictateComparison,
  ReviewerResult,
  StudioResult,
} from "@/lib/types";

function speakInBrowser(text: string, language: LanguageCode) {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = language;
  window.speechSynthesis.speak(utterance);
}

async function blobToBase64(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = "";
  bytes.forEach((value) => {
    binary += String.fromCharCode(value);
  });
  return btoa(binary);
}

async function recordClip(ms: number): Promise<{ blob: Blob; base64: string }> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new DOMException("Microphone is unavailable.", "NotAllowedError");
  }
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const recorder = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  const blob = await new Promise<Blob>((resolve, reject) => {
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    recorder.onerror = () => reject(new Error("Could not record audio."));
    recorder.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      resolve(new Blob(chunks, { type: recorder.mimeType || "audio/webm" }));
    };
    recorder.start();
    window.setTimeout(() => {
      if (recorder.state === "recording") recorder.stop();
    }, ms);
  });
  return { blob, base64: await blobToBase64(blob) };
}

export function SecondOpinionPanel({ record }: { record: AnalyzeResponse }) {
  const opinion = record.second_opinion;
  return (
    <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Second Opinion (Token Factory)</h2>
        <span className="text-xs uppercase tracking-wide text-slate-500">{opinion.model_label}</span>
      </div>
      <p className="mt-2 text-sm leading-6 text-slate-700">{opinion.summary}</p>
      <ul className="mt-4 space-y-3">
        {opinion.agreements.map((item) => (
          <li key={item.topic} className="rounded-2xl bg-paper px-4 py-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium">{item.topic}</span>
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                {item.status === "agree" ? "Agree" : item.status}
              </span>
            </div>
            <p className="mt-1 text-slate-700">Sarvam 105B: {item.sarvam_105b}</p>
            <p className="mt-1 text-slate-700">Token Factory: {item.token_factory}</p>
          </li>
        ))}
      </ul>
      {opinion.additional_flags.length > 0 && (
        <div className="mt-4">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Additional clauses flagged
          </h3>
          <ul className="mt-3 space-y-2 text-sm">
            {opinion.additional_flags.map((flag) => (
              <li key={flag.title} className="rounded-xl bg-amber-50 px-3 py-2">
                <span className="font-medium">{flag.title}.</span> {flag.detail}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export function DictatePanel({
  record,
  language,
  live,
  preferDemo,
}: {
  record: AnalyzeResponse;
  language: LanguageCode;
  live: boolean;
  preferDemo: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DictateComparison | null>(null);
  const sample = record.sample_id ? SAMPLE_VOICE_NOTES[record.sample_id] : undefined;

  async function run(input: { useSample?: boolean; spokenText?: string; audioBase64?: string; contentType?: string }) {
    setBusy(true);
    setError(null);
    try {
      setResult(
        await compareVerbalPromise({
          analysis: record.analysis,
          sampleId: record.sample_id,
          language,
          spokenText: input.spokenText,
          audioBase64: input.audioBase64,
          contentType: input.contentType,
          filename: "promise.webm",
          preferDemo,
          useSample: input.useSample,
        }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not compare the spoken promise");
    } finally {
      setBusy(false);
    }
  }

  async function recordPromise() {
    setError(null);
    setBusy(true);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        await run({ useSample: true, spokenText: sample?.spoken });
        return;
      }
      const clip = await recordClip(8000);
      await run({ audioBase64: clip.base64, contentType: clip.blob.type });
    } catch (err) {
      if (isMicDenied(err) || !live) {
        await run({ useSample: true, spokenText: sample?.spoken });
        return;
      }
      setError(err instanceof Error ? err.message : "Could not record the voice note");
      setBusy(false);
    }
  }

  return (
    <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-semibold">Verbal Promise vs. Written Fine Print</h2>
      <p className="mt-1 text-sm text-slate-600">
        Record what the bank, insurer, or landlord promised. Sarvam Dictate keeps terms such as Demat, AMC, NACH, and
        co-pay, then SignSafe marks matches and contradictions.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {sample && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void run({ useSample: true, spokenText: sample.spoken })}
            className="rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {sample.label}
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() => void recordPromise()}
          className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-semibold disabled:opacity-60"
        >
          {busy ? "Checking…" : live ? "Record voice note" : "Record (Demo uses sample if mic fails)"}
        </button>
      </div>
      {sample && <p className="mt-3 rounded-2xl bg-paper px-4 py-3 text-sm leading-6">{sample.spoken}</p>}
      {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
      {result && (
        <div className="mt-4 space-y-4">
          <p className="text-sm leading-6 text-slate-700">{result.finished_text}</p>
          {result.structured_promises.length > 0 && (
            <p className="text-xs text-slate-500">Promises: {result.structured_promises.join(" · ")}</p>
          )}
          <div className="grid gap-4 md:grid-cols-2">
            <CompareList title="Matches" items={result.matches} tone="match" />
            <CompareList title="Contradictions" items={result.contradictions} tone="miss" />
          </div>
          {result.note && <p className="text-xs text-slate-500">{result.note}</p>}
        </div>
      )}
    </section>
  );
}

function CompareList({
  title,
  items,
  tone,
}: {
  title: string;
  items: { promise: string; clause: string; note: string }[];
  tone: "match" | "miss";
}) {
  return (
    <div>
      <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">{title}</h3>
      <ul className="mt-3 space-y-2 text-sm">
        {items.length === 0 && <li className="rounded-xl bg-paper px-3 py-2">None found.</li>}
        {items.map((item) => (
          <li
            key={`${item.promise}-${item.clause}`}
            className={`rounded-xl px-3 py-2 ${tone === "match" ? "bg-emerald-50" : "bg-red-50"}`}
          >
            <p className="font-medium">{item.promise}</p>
            <p className="text-xs text-leaf">{item.clause}</p>
            <p className="mt-1 text-slate-700">{item.note}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function StudioPanel({
  record,
  language,
  preferDemo,
}: {
  record: AnalyzeResponse;
  language: LanguageCode;
  preferDemo: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<StudioResult | null>(null);
  const [previewLang, setPreviewLang] = useState<LanguageCode>(language);

  async function requestDub() {
    setBusy(true);
    setError(null);
    try {
      setResult(
        await runContentStudio({
          action: "dub",
          analysis: record.analysis,
          sampleId: record.sample_id,
          language,
          text: record.localized.warnings_for_speech.join(" "),
          preferDemo,
        }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not prepare dubbed warnings");
    } finally {
      setBusy(false);
    }
  }

  async function cloneVoice() {
    setBusy(true);
    setError(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        await requestDubFallback();
        return;
      }
      const clip = await recordClip(12000);
      const studio = await runContentStudio({
        action: "clone",
        analysis: record.analysis,
        sampleId: record.sample_id,
        language,
        text: record.localized.warnings_for_speech.join(" "),
        audioBase64: clip.base64,
        contentType: clip.blob.type,
        filename: "voice-sample.webm",
        preferDemo,
      });
      setResult(studio);
      if (studio.audio_base64) {
        const audio = new Audio(`data:${studio.mime_type || "audio/wav"};base64,${studio.audio_base64}`);
        await audio.play();
      }
    } catch (err) {
      if (isMicDenied(err)) {
        try {
          await requestDubFallback();
        } catch (fallbackError) {
          setError(
            fallbackError instanceof Error
              ? fallbackError.message
              : "Could not prepare the demo warning preview",
          );
        }
        return;
      }
      setError(err instanceof Error ? err.message : "Could not clone the voice sample");
    } finally {
      setBusy(false);
    }
  }

  async function requestDubFallback() {
    const studio = await runContentStudio({
      action: "dub",
      analysis: record.analysis,
      sampleId: record.sample_id,
      language,
      text: record.localized.warnings_for_speech.join(" "),
      preferDemo,
    });
    setResult({
      ...studio,
      note: studio.note || "Microphone access was unavailable, so SignSafe used the demo warning preview.",
    });
  }

  const selected = result?.dubbed_warnings.find((item) => item.language === previewLang);

  return (
    <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-semibold">Content Studio</h2>
      <p className="mt-1 text-sm text-slate-600">
        Preview a localized contract-warning clip in 10 Indian languages and English, or record a 10–15s sample to hear
        the warning in a familiar voice. Live dubbing and cloning use the daily Sarvam cap because they are billed.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void requestDub()}
          className="rounded-xl bg-saffron px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {busy ? "Preparing…" : "Preview localized warnings"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void cloneVoice()}
          className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-semibold disabled:opacity-60"
        >
          Record 12s voice sample
        </button>
      </div>
      {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
      {result && (
        <div className="mt-4 space-y-3">
          <label className="block text-sm font-medium">
            Warning language
            <select
              className="mt-2 w-full rounded-xl border border-stone-300 bg-paper px-3 py-2 font-normal"
              value={previewLang}
              onChange={(event) => setPreviewLang(event.target.value as LanguageCode)}
            >
              {LANGUAGES.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.name} · {item.nativeName}
                </option>
              ))}
            </select>
          </label>
          {selected && (
            <>
              <p className="rounded-2xl bg-paper px-4 py-3 text-sm leading-6">{selected.text}</p>
              <button
                type="button"
                onClick={() => {
                  if (selected.audio_url) {
                    void new Audio(selected.audio_url).play();
                  } else {
                    speakInBrowser(selected.text, selected.language);
                  }
                }}
                className="rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-white"
              >
                Play warning
              </button>
            </>
          )}
          {result.note && <p className="text-xs text-slate-500">{result.note}</p>}
        </div>
      )}
    </section>
  );
}

export function ReviewerPanel({
  record,
  language,
  preferDemo,
}: {
  record: AnalyzeResponse;
  language: LanguageCode;
  preferDemo: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ReviewerResult | null>(null);
  const [copied, setCopied] = useState(false);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      setResult(
        await runReviewer({
          analysis: record.analysis,
          excerpt: record.excerpt,
          sampleId: record.sample_id,
          language,
          preferDemo,
        }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reviewer failed");
    } finally {
      setBusy(false);
    }
  }

  async function copyDraft() {
    if (!result) return;
    await navigator.clipboard.writeText(`${result.pushback_email.subject}\n\n${result.pushback_email.body}`);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-semibold">SignSafe Reviewer & Pushback Drafter</h2>
      <p className="mt-1 text-sm text-slate-600">
        A multi-step Managed Agents pass checks flagged clauses against Indian consumer, RBI, IRDAI, and rental norms,
        then drafts a polite note asking to remove optional fees before you sign.
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={() => void run()}
        className="mt-4 rounded-xl bg-leaf px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
      >
        {busy ? "Reviewing…" : "Run reviewer"}
      </button>
      {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
      {result && (
        <div className="mt-4 space-y-4">
          <ol className="space-y-2 text-sm">
            {result.steps.map((step, index) => (
              <li key={step.title} className="rounded-2xl bg-paper px-4 py-3">
                <p className="font-medium">
                  {index + 1}. {step.title}
                </p>
                <p className="mt-1 text-slate-700">{step.detail}</p>
              </li>
            ))}
          </ol>
          <ul className="space-y-2 text-sm">
            {result.norms_checked.map((item) => (
              <li key={item.norm} className="rounded-xl border border-stone-200 px-3 py-2">
                <p className="font-medium">{item.norm}</p>
                <p className="mt-1 text-slate-700">{item.finding}</p>
              </li>
            ))}
          </ul>
          <div className="rounded-2xl border border-stone-200 px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Ready-to-copy pushback</p>
              <button
                type="button"
                onClick={() => void copyDraft()}
                className="rounded-full bg-leaf px-3 py-1 text-xs font-semibold text-white"
              >
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <p className="mt-2 text-sm font-medium">{result.pushback_email.subject}</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{result.pushback_email.body}</p>
          </div>
          {result.note && <p className="text-xs text-slate-500">{result.note}</p>}
        </div>
      )}
    </section>
  );
}

const DEMO_VOICE_TURNS = [
  "Judge: Which signature boxes can I skip in this salary kit?",
  "SignSafe: Skip boxes 8, 9 and 10. Those open the demat and trading accounts and the auto-debit for the ₹750 yearly fee.",
  "Judge: What should I tell the branch?",
  "SignSafe: Ask them to remove pages 14–19 and open only the salary savings account.",
];

export function TalkToSignSafePanel({
  live,
  voiceReady,
  preferDemo,
}: {
  live: boolean;
  voiceReady: boolean;
  preferDemo: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("Idle");
  const [lines, setLines] = useState<string[]>([]);
  const agentRef = useRef<{ stop: () => Promise<void> } | null>(null);

  async function startTalk(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setLines([]);
    try {
      const session = await startVoiceSession(preferDemo);
      if (session.mode !== "live") {
        setStatus("Demo preview");
        setLines([
          session.note ||
            "Talk to SignSafe is ready. Turn off Demo Mode after the dashboard IDs are set to start a spoken walkthrough.",
        ]);
        return;
      }
      const sdk = await import("@sarvam/voice-agents-sdk/browser");
      const audioInterface = new sdk.BrowserAudioInterface();
      const agent = new sdk.ConversationAgent({
        apiKey: "",
        baseUrl: "/api/voice-runtime/",
        config: {
          org_id: session.org_id || "",
          workspace_id: session.workspace_id || "",
          app_id: session.app_id || "",
          user_identifier: "signsafe-web",
          user_identifier_type: "custom",
          interaction_type: sdk.InteractionType.CALL,
          input_sample_rate: 16000,
          output_sample_rate: 16000,
        },
        audioInterface,
        stateCallback: (state) => setStatus(String(state)),
        transcriptCallback: async (msg) => {
          setLines((current) => [...current, `${msg.role}: ${msg.content}`]);
        },
      });
      agentRef.current = agent;
      await agent.start();
      await agent.waitForConnect(10);
    } catch (err) {
      setStatus("Could not start");
      setLines([err instanceof Error ? err.message : "Voice walkthrough failed"]);
    } finally {
      setBusy(false);
    }
  }

  async function stopTalk() {
    await agentRef.current?.stop();
    agentRef.current = null;
    setStatus("Idle");
  }

  return (
    <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Talk to SignSafe (Voice Agent)</h2>
        {!voiceReady && (
          <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-950">
            Demo Walkthrough — set SARVAM_VOICE_* env vars for live telephony/WebRTC
          </span>
        )}
      </div>
      <p className="mt-1 text-sm text-slate-600">
        Inspect a spoken walkthrough of the risk report. Live Voice Agents stay off until the dashboard IDs are set.
      </p>
      {!voiceReady && (
        <div className="mt-4">
          <button
            type="button"
            onClick={() => {
              setStatus("Demo walkthrough");
              setLines(DEMO_VOICE_TURNS);
            }}
            className="rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-white"
          >
            Play demo walkthrough
          </button>
        </div>
      )}
      <form onSubmit={(event) => void startTalk(event)} className={`mt-4 flex flex-wrap gap-2 ${voiceReady ? "" : "hidden"}`}>
        <button
          type="submit"
          disabled={busy}
          className="rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {live ? "Start voice walkthrough" : "Preview Talk to SignSafe"}
        </button>
        <button
          type="button"
          onClick={() => void stopTalk()}
          className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-semibold"
        >
          Stop
        </button>
      </form>
      <p className="mt-3 text-xs uppercase tracking-wide text-slate-500">{status}</p>
      {lines.length > 0 && (
        <ul className="mt-3 space-y-2 text-sm">
          {lines.map((line) => (
            <li key={line} className="rounded-xl bg-paper px-3 py-2">
              {line}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
