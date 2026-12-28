"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  DictatePanel,
  ReviewerPanel,
  SecondOpinionPanel,
  StudioPanel,
  TalkToSignSafePanel,
} from "@/components/SuitePanels";
import { analyzeDocument, askQuestion, generateAudio, getStatus, unlockLiveMode } from "@/lib/api";
import { getUiCopy, localizeReport } from "@/lib/demo-i18n";
import { LANGUAGES, type LanguageCode } from "@/lib/languages";
import { PERSONAS } from "@/lib/personas";
import { SAMPLE_DOCUMENTS } from "@/lib/samples";
import type {
  AnalyzeResponse,
  PersonaId,
  SampleId,
  StatusResponse,
  Verdict,
} from "@/lib/types";

function verdictLabel(verdict?: Verdict) {
  if (verdict === "SAFE") return "SAFE";
  if (verdict === "WATCH_OUT") return "WATCH OUT";
  return "DON'T SIGN YET";
}

function verdictClass(verdict?: Verdict) {
  if (verdict === "SAFE") return "bg-emerald-600 text-white";
  if (verdict === "WATCH_OUT") return "bg-amber-500 text-ink";
  return "bg-red-700 text-white";
}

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

function speakInBrowser(text: string, language: LanguageCode) {
  if (typeof window === "undefined" || !window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = language;
  utterance.rate = 1;
  window.speechSynthesis.speak(utterance);
}

async function playBase64Clips(clips: string[], mimeType: string) {
  for (const clip of clips) {
    const audio = new Audio(`data:${mimeType};base64,${clip}`);
    await audio.play();
    await new Promise<void>((resolve) => {
      audio.onended = () => resolve();
      audio.onerror = () => resolve();
    });
  }
}

export default function HomePage() {
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [language, setLanguage] = useState<LanguageCode>("en-IN");
  const [persona, setPersona] = useState<PersonaId>("strict-parent");
  const [file, setFile] = useState<File | null>(null);
  const [pasted, setPasted] = useState("");
  const [busy, setBusy] = useState(false);
  const [audioBusy, setAudioBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [record, setRecord] = useState<AnalyzeResponse | null>(null);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState<string | null>(null);
  const [citations, setCitations] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);
  const [recording, setRecording] = useState(false);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [passcode, setPasscode] = useState("");
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const reportRef = useRef<HTMLElement | null>(null);

  const copy = getUiCopy(language);
  const live = status?.live ?? false;
  const answerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    getStatus()
      .then(setStatus)
      .catch(() =>
        setStatus({
          mode: "demo",
          live: false,
          live_available: false,
          tts_model: "bulbul:v3",
          languages: LANGUAGES.map((item) => item.code),
          voice_agents_ready: false,
        }),
      );
  }, []);

  const skippable = useMemo(
    () => (record?.analysis.signature_boxes || []).filter((box) => box.can_skip),
    [record],
  );

  useEffect(() => {
    setRecord((current) => {
      if (!current || current.language === language) return current;
      return {
        ...current,
        language,
        localized: localizeReport(current.analysis, language, current.sample_id),
      };
    });
  }, [language]);

  useEffect(() => {
    if (answer) answerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [answer]);

  useEffect(() => {
    if (!record) return;
    reportRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [record]);

  async function runAnalyze(input: { file?: File | null; text?: string; sampleId?: SampleId }) {
    setBusy(true);
    setError(null);
    setAnswer(null);
    setCitations([]);
    try {
      const result = await analyzeDocument({
        file: input.file,
        text: input.text,
        sampleId: input.sampleId,
        language,
      });
      setRecord(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Analysis failed");
    } finally {
      setBusy(false);
    }
  }

  async function onAnalyze(event: FormEvent) {
    event.preventDefault();
    if (file) {
      await runAnalyze({ file });
      return;
    }
    if (pasted.trim()) {
      await runAnalyze({ text: pasted });
      return;
    }
    setError("Upload a PDF, paste text, or pick a sample document.");
  }

  async function onPlayWarning() {
    if (!record) return;
    setAudioBusy(true);
    setError(null);
    try {
      const audio = await generateAudio({
        analysis: record.analysis,
        sampleId: record.sample_id,
        language,
        persona,
        text: record.localized.warnings_for_speech.join(" "),
      });
      if (audio.audio_clips.length && audio.mime_type) {
        await playBase64Clips(audio.audio_clips, audio.mime_type);
      } else {
        speakInBrowser(audio.text, audio.spoken_language);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not play the warning");
    } finally {
      setAudioBusy(false);
    }
  }

  async function submitQuestion(text: string) {
    if (!record) {
      setError("Analyse a document before asking a follow-up question.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await askQuestion({
        documentId: record.document_id,
        question: text,
        language,
        persona,
        analysis: record.analysis,
        excerpt: record.excerpt,
        sampleId: record.sample_id,
      });
      setAnswer(result.answer);
      setCitations(result.citations);
      if (result.audio_base64) {
        await playBase64Clips([result.audio_base64], "audio/wav");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Question failed");
    } finally {
      setBusy(false);
    }
  }

  async function onAsk(event: FormEvent) {
    event.preventDefault();
    if (!question.trim()) {
      setError("Type a follow-up question first.");
      return;
    }
    await submitQuestion(question.trim());
  }

  async function startVoiceQuestion() {
    setError(null);
    const SpeechRecognitionCtor =
      typeof window !== "undefined"
        ? window.SpeechRecognition || window.webkitSpeechRecognition
        : undefined;

    if (!live && SpeechRecognitionCtor) {
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = language;
      recognition.interimResults = false;
      recognition.onresult = (event: SpeechRecognitionEvent) => {
        const transcript = event.results[0]?.[0]?.transcript || "";
        setQuestion(transcript);
        if (transcript) void submitQuestion(transcript);
      };
      recognition.onerror = () => setError("Could not hear a question. Type it instead.");
      recognition.start();
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setError("This browser cannot record audio. Type the question instead.");
      return;
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const recorder = new MediaRecorder(stream);
    chunksRef.current = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunksRef.current.push(event.data);
    };
    recorder.onstop = async () => {
      stream.getTracks().forEach((track) => track.stop());
      setRecording(false);
      const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
      const buffer = await blob.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let binary = "";
      bytes.forEach((value) => {
        binary += String.fromCharCode(value);
      });
      if (!record) return;
      setBusy(true);
      try {
        const result = await askQuestion({
          documentId: record.document_id,
          audioBase64: btoa(binary),
          contentType: blob.type,
          filename: "question.webm",
          language,
          persona,
          analysis: record.analysis,
          excerpt: record.excerpt,
          sampleId: record.sample_id,
        });
        setQuestion(result.transcript);
        setAnswer(result.answer);
        setCitations(result.citations);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Voice question failed");
      } finally {
        setBusy(false);
      }
    };
    mediaRef.current = recorder;
    recorder.start();
    setRecording(true);
    window.setTimeout(() => {
      if (mediaRef.current?.state === "recording") mediaRef.current.stop();
    }, 6000);
  }

  async function copyPushback() {
    if (!record) return;
    const email = record.localized.pushback_email;
    await navigator.clipboard.writeText(`${email.subject}\n\n${email.body}`);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  async function onUnlock(event: FormEvent) {
    event.preventDefault();
    setUnlockError(null);
    try {
      await unlockLiveMode(passcode);
      setPasscode("");
      setUnlockOpen(false);
      setStatus(await getStatus());
    } catch (err) {
      setUnlockError(err instanceof Error ? err.message : "Could not unlock live mode");
    }
  }

  return (
    <main className="mx-auto min-h-screen max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <div
        className={`mb-6 flex flex-col gap-3 rounded-2xl px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between ${
          live ? "bg-leaf/10 text-leaf" : "bg-saffron/15 text-amber-950"
        }`}
      >
        <p>{live ? copy.liveBanner : copy.demoBanner}</p>
        {status?.live_available && !live && (
          <button
            type="button"
            onClick={() => setUnlockOpen((open) => !open)}
            className="rounded-full bg-ink px-3 py-1 text-xs font-semibold text-white"
          >
            Unlock Live Sarvam Mode
          </button>
        )}
      </div>
      {unlockOpen && (
        <form
          onSubmit={onUnlock}
          className="mb-6 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm"
        >
          <p className="text-sm font-medium">Unlock Live Sarvam Mode</p>
          <p className="mt-1 text-xs text-slate-600">
            Public visitors stay in Demo Mode. Enter the server passcode to use live Sarvam calls.
          </p>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              type="password"
              autoComplete="off"
              className="flex-1 rounded-xl border border-stone-300 px-3 py-2 text-sm"
              value={passcode}
              onChange={(event) => setPasscode(event.target.value)}
              placeholder="Live access passcode"
            />
            <button
              type="submit"
              className="rounded-xl bg-leaf px-4 py-2 text-sm font-semibold text-white"
            >
              Unlock
            </button>
          </div>
          {unlockError && <p className="mt-2 text-sm text-red-700">{unlockError}</p>}
        </form>
      )}

      <header className="mb-8 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.22em] text-leaf">SignSafe</p>
          <h1 className="mt-2 max-w-3xl text-4xl font-semibold leading-tight sm:text-5xl">
            Read the fine print before you sign.
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-slate-700">
            Scan a bank kit, insurance renewal, or lease. SignSafe flags hidden charges,
            bundled products, and signature boxes you can skip, cross-checks a second
            opinion, compares verbal promises with the fine print, and warns you out loud
            in 10 Indian languages and English.
          </p>
        </div>
        {record && (
          <div className={`rounded-full px-5 py-2 text-sm font-bold tracking-wide ${verdictClass(record.analysis.verdict)}`}>
            {verdictLabel(record.analysis.verdict)}
          </div>
        )}
      </header>

      <section className="mb-6 grid gap-3 md:grid-cols-3">
        {SAMPLE_DOCUMENTS.map((sample) => (
          <button
            key={sample.id}
            type="button"
            disabled={busy}
            onClick={() => runAnalyze({ sampleId: sample.id })}
            className="rounded-3xl border border-stone-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-saffron/50 disabled:opacity-60"
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-saffron">
              One-click sample
            </p>
            <h2 className="mt-2 text-lg font-semibold">{sample.title}</h2>
            <p className="mt-1 text-xs text-slate-500">{sample.subtitle}</p>
            <p className="mt-3 text-sm leading-6 text-slate-700">{sample.blurb}</p>
          </button>
        ))}
      </section>

      <section className="grid gap-6 lg:grid-cols-[minmax(0,22rem)_1fr]">
        <form
          onSubmit={onAnalyze}
          className="h-fit rounded-3xl border border-stone-200 bg-white p-6 shadow-sm"
        >
          <h2 className="text-lg font-semibold">Upload or paste</h2>
          <p className="mt-1 text-sm text-slate-600">
            Real PDF scan or pasted contract text. 8 MB limit.
          </p>

          <label className="mt-5 block text-sm font-medium">Language</label>
          <select
            className="mt-2 w-full rounded-xl border border-stone-300 bg-paper px-3 py-2"
            value={language}
            onChange={(event) => setLanguage(event.target.value as LanguageCode)}
          >
            {LANGUAGES.map((item) => (
              <option key={item.code} value={item.code}>
                {item.name} · {item.nativeName}
              </option>
            ))}
          </select>

          <label className="mt-5 flex cursor-pointer flex-col items-center rounded-2xl border border-dashed border-stone-300 bg-paper px-4 py-8 text-center">
            <span className="text-sm font-medium">
              {file ? file.name : "Drop a PDF here or browse"}
            </span>
            <span className="mt-1 text-xs text-slate-500">
              Salary kits, policies, leases, and other fine print
            </span>
            <input
              className="sr-only"
              type="file"
              accept="application/pdf,.txt,text/plain"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
            />
          </label>

          <label className="mt-5 block text-sm font-medium">Paste text</label>
          <textarea
            className="mt-2 h-32 w-full rounded-xl border border-stone-300 bg-paper px-3 py-2 text-sm"
            placeholder={copy.pastePlaceholder}
            value={pasted}
            onChange={(event) => setPasted(event.target.value)}
          />

          <button
            type="submit"
            disabled={busy}
            className="mt-5 w-full rounded-xl bg-ink px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
          >
            {busy ? copy.analyzing : copy.analyze}
          </button>
          {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
        </form>

        <div className="space-y-6">
          <section
            ref={reportRef}
            id="risk-report"
            className="scroll-mt-4 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">Risk report</h2>
              <span className="text-xs uppercase tracking-wide text-slate-500">
                {record
                  ? `${record.mode} · ${record.filename}${record.parse_engine === "document-ai" ? " · Document AI" : ""}`
                  : "Waiting for a document"}
              </span>
            </div>

            {!record ? (
              <p className="mt-4 text-sm leading-6 text-slate-600">
                Pick a sample kit or upload your own PDF. The report will show the verdict,
                hidden yearly cost, clause citations, and which signature boxes to skip.
              </p>
            ) : (
              <>
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <span className={`rounded-full px-3 py-1 text-xs font-bold ${verdictClass(record.analysis.verdict)}`}>
                    {verdictLabel(record.analysis.verdict)}
                  </span>
                  <span className="rounded-full bg-paper px-3 py-1 text-sm font-semibold">
                    Hidden cost ≈ ₹{record.analysis.hidden_annual_cost_inr.toLocaleString("en-IN")}
                  </span>
                </div>
                <p className="mt-4 text-sm leading-6 text-slate-700">{record.localized.summary}</p>
                <p className="mt-2 text-xs text-slate-500">{record.analysis.hidden_cost_note}</p>

                <div className="mt-6 grid gap-4 md:grid-cols-2">
                  <ReportList
                    title="Hidden fees"
                    items={record.analysis.hidden_fees.map(
                      (fee) =>
                        `${fee.name} — ${fee.amount}${fee.page ? ` · p.${fee.page}` : ""}. ${fee.why_it_matters}`,
                    )}
                  />
                  <ReportList
                    title="Bundled products"
                    items={record.analysis.bundled_products.map(
                      (product) => `${product.name}. ${product.opt_out}`,
                    )}
                  />
                </div>

                <div className="mt-6">
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                    Clause-by-clause
                  </h3>
                  <ul className="mt-3 space-y-3">
                    {record.analysis.risky_clauses.map((clause) => (
                      <li key={clause.id} className="rounded-2xl bg-paper px-4 py-3 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-medium">{clause.title}</span>
                          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${severityClass(clause.risk)}`}>
                            {clause.risk}
                          </span>
                        </div>
                        <p className="mt-1 text-xs font-medium text-leaf">{clause.citation}</p>
                        <p className="mt-1 leading-6 text-slate-700">{clause.text}</p>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6">
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
                    Signature-box checklist
                  </h3>
                  <ul className="mt-3 space-y-2">
                    {record.analysis.signature_boxes.map((box) => (
                      <li
                        key={box.id}
                        className="flex flex-col gap-1 rounded-2xl border border-stone-200 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <p className="font-medium">
                            {box.label} · page {box.page}
                          </p>
                          <p className="text-slate-600">{box.warning}</p>
                        </div>
                        <span
                          className={`w-fit rounded-full px-3 py-1 text-xs font-bold ${
                            box.action === "SKIP" ? "bg-red-100 text-red-800" : "bg-emerald-100 text-emerald-800"
                          }`}
                        >
                          {box.action}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {skippable.length > 0 && (
                    <p className="mt-3 text-sm text-leaf">
                      {skippable.length} signature box{skippable.length === 1 ? "" : "es"} can be skipped or questioned.
                    </p>
                  )}
                </div>
              </>
            )}
          </section>

          {record && <SecondOpinionPanel key={`opinion-${record.document_id}`} record={record} />}
          {record && (
            <DictatePanel key={`dictate-${record.document_id}`} record={record} language={language} live={live} />
          )}
          {record && <StudioPanel key={`studio-${record.document_id}`} record={record} language={language} />}
          {record && <ReviewerPanel key={`reviewer-${record.document_id}`} record={record} language={language} />}
          {status?.voice_agents_ready && <TalkToSignSafePanel live={live} />}

          <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold">Spoken warning</h2>
            <p className="mt-1 text-sm text-slate-600">
              10 Indian languages + English.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium">
                Persona
                <select
                  className="mt-2 w-full rounded-xl border border-stone-300 bg-paper px-3 py-2 font-normal"
                  value={persona}
                  onChange={(event) => setPersona(event.target.value as PersonaId)}
                >
                  {PERSONAS.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex items-end">
                <button
                  type="button"
                  disabled={!record || audioBusy}
                  onClick={onPlayWarning}
                  className="w-full rounded-xl bg-saffron px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                >
                  {audioBusy ? "Preparing audio…" : copy.playWarning}
                </button>
              </div>
            </div>
            {record && (
              <p className="mt-4 rounded-2xl bg-paper px-4 py-3 text-sm leading-6">
                {record.localized.warnings_for_speech.join(" ")}
              </p>
            )}
          </section>

          <section className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-semibold">Ask by voice or text</h2>
            <p className="mt-1 text-sm text-slate-600">
              Follow-ups stay grounded in the analysed document.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {(record?.analysis.suggested_questions || [
                "Which signature boxes can I skip?",
                "What is the yearly hidden cost?",
              ]).map((item) => (
                <button
                  key={item}
                  type="button"
                  disabled={!record || busy}
                  onClick={() => {
                    setQuestion(item);
                    void submitQuestion(item);
                  }}
                  className="rounded-full border border-stone-300 bg-paper px-3 py-1 text-xs font-medium disabled:opacity-60"
                >
                  {item}
                </button>
              ))}
            </div>
            <form onSubmit={onAsk} className="mt-4 flex flex-col gap-3 sm:flex-row">
              <input
                className="flex-1 rounded-xl border border-stone-300 px-3 py-2 text-sm"
                placeholder="Which signature boxes can I skip?"
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
              />
              <button
                type="button"
                disabled={!record || busy}
                onClick={() => void startVoiceQuestion()}
                className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-semibold disabled:opacity-60"
              >
                {recording ? "Listening…" : "Mic"}
              </button>
              <button
                type="submit"
                disabled={!record || busy}
                className="rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
              >
                {copy.ask}
              </button>
            </form>
            {answer && (
              <div
                ref={answerRef}
                className="mt-4 rounded-2xl bg-paper px-4 py-3 text-sm leading-6"
              >
                <p>{answer}</p>
                {citations.length > 0 && (
                  <p className="mt-2 text-xs text-leaf">{citations.join(" · ")}</p>
                )}
              </div>
            )}
            {record && (
              <div className="mt-5 rounded-2xl border border-stone-200 px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Draft pushback email / message
                  </p>
                  <button
                    type="button"
                    onClick={() => void copyPushback()}
                    className="rounded-full bg-leaf px-3 py-1 text-xs font-semibold text-white"
                  >
                    {copied ? copy.copied : copy.copy}
                  </button>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  First-pass scan draft. Run the reviewer above for a norms-checked version.
                </p>
                <p className="mt-2 text-sm font-medium">{record.localized.pushback_email.subject}</p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">
                  {record.localized.pushback_email.body}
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
      <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500">{title}</h3>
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
