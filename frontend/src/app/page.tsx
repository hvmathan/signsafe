"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { AwsStatus } from "@/components/AwsStatus";
import { JudgeTour, JUDGE_TOUR_STEPS } from "@/components/JudgeTour";
import { ReportWorkbench } from "@/components/ReportWorkbench";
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
import { DEFAULT_LANGUAGE } from "@/lib/mic";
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
  const [language, setLanguage] = useState<LanguageCode>(DEFAULT_LANGUAGE);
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
  const [tourStep, setTourStep] = useState<number | null>(null);
  const [preferDemo, setPreferDemo] = useState(false);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const reportRef = useRef<HTMLElement | null>(null);

  const copy = getUiCopy(language);
  const live = Boolean(status?.live) && !preferDemo;
  const answerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    getStatus()
      .then(setStatus)
      .catch(() =>
        setStatus({
          mode: "demo",
          live: false,
          live_available: false,
          passcode_required: false,
          tts_model: "bulbul:v3",
          languages: LANGUAGES.map((item) => item.code),
          voice_agents_ready: false,
        }),
      );
  }, []);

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
        preferDemo,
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
        preferDemo,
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
        preferDemo,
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
          preferDemo,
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

  async function startJudgeTour() {
    setTourStep(0);
    await runAnalyze({ sampleId: "salary-kit" });
  }

  async function advanceJudgeTour() {
    const next = (tourStep ?? 0) + 1;
    if (next >= JUDGE_TOUR_STEPS) {
      setTourStep(null);
      return;
    }
    setTourStep(next);
    const targets = [
      "risk-report",
      "risk-report",
      "savings-counter",
      "second-opinion",
      "dictate-panel",
      "spoken-warning",
      "pushback-draft",
    ];
    if (next === 5) setLanguage("ta-IN");
    window.setTimeout(() => {
      document.getElementById(targets[next])?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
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
        <p>
          {live
            ? "Live Sarvam Mode — judges and visitors can scan with Sarvam AI. Limit: 5 live scans per hour per visitor, 150 live calls per day."
            : preferDemo
              ? "Demo Mode — instant samples and local analysis. Turn Demo Mode off for live Sarvam scans."
              : copy.demoBanner}
        </p>
        <AwsStatus />
        {status?.live_available && !status.passcode_required && (
          <button
            type="button"
            onClick={() => setPreferDemo((value) => !value)}
            className="rounded-full bg-ink px-3 py-1 text-xs font-semibold text-white"
          >
            {preferDemo ? "Use live Sarvam" : "Demo Mode"}
          </button>
        )}
        {status?.passcode_required && status.live_available && !status.live && (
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
            Live Sarvam is locked on this server. Enter the optional passcode to use live calls.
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
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void startJudgeTour()}
            className="rounded-full bg-saffron px-4 py-2 text-sm font-semibold text-white"
          >
            Judge Demo (60s)
          </button>
          {record && (
            <div className={`rounded-full px-5 py-2 text-sm font-bold tracking-wide ${verdictClass(record.analysis.verdict)}`}>
              {verdictLabel(record.analysis.verdict)}
            </div>
          )}
        </div>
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
                {record.notice && (
                  <p className="mt-3 rounded-2xl bg-amber-50 px-3 py-2 text-sm text-amber-950">{record.notice}</p>
                )}

                <ReportWorkbench
                  key={record.document_id}
                  report={record.analysis}
                  documentText={record.document_text || record.excerpt}
                  pipeline={record.pipeline || []}
                />
              </>
            )}
          </section>

          {record && (
            <div id="second-opinion">
              <SecondOpinionPanel key={`opinion-${record.document_id}`} record={record} />
            </div>
          )}
          {record && (
            <div id="dictate-panel">
              <DictatePanel
                key={`dictate-${record.document_id}`}
                record={record}
                language={language}
                live={live}
                preferDemo={preferDemo}
              />
            </div>
          )}
          {record && (
            <StudioPanel
              key={`studio-${record.document_id}`}
              record={record}
              language={language}
              preferDemo={preferDemo}
            />
          )}
          {record && (
            <div id="reviewer-panel">
              <ReviewerPanel
                key={`reviewer-${record.document_id}`}
                record={record}
                language={language}
                preferDemo={preferDemo}
              />
            </div>
          )}
          <TalkToSignSafePanel
            live={live}
            voiceReady={Boolean(status?.voice_agents_ready)}
            preferDemo={preferDemo}
          />

          <section id="spoken-warning" className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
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
              <div id="pushback-draft" className="mt-5 rounded-2xl border border-stone-200 px-4 py-3">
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
      {tourStep !== null && (
        <JudgeTour
          step={tourStep}
          onClose={() => setTourStep(null)}
          onNext={() => void advanceJudgeTour()}
        />
      )}
    </main>
  );
}
