# SignSafe

**SignSafe** is a multilingual AI fine-print and hidden-charge detector for the Sarvam Year-End Hackathon (25–30 December 2026). It reads dense Indian paperwork, flags fees and clauses people usually miss, cross-checks a second model, compares verbal promises with the written contract, answers follow-up questions by voice, and speaks urgent warnings aloud.

> Status: comprehensive multilingual contract-protection suite. Public visitors always get Interactive Demo Mode. Live Sarvam calls run only after a server-verified unlock passcode, with durable rate limits and a daily spend cap.

## Live demo

Live Demo URL: https://signsafe.apps.grok.bot

Until the public URL is confirmed, run the app locally with the instructions below. Demo Mode does not need a Sarvam key.

## The problem

People in India are routinely handed 25–30 page bank account opening kits, insurance policies, loan agreements, or leases with 10+ signature boxes. The pages are dense, bilingual, and designed to be signed quickly at a branch desk.

A common salary-account story: you came in to open a savings account for your pay credit. Buried in the kit is a trading / demat consent. If you sign every box, the bank can open a bundled brokerage account with annual maintenance charges you never asked for. Similar traps show up as insurance riders, auto-renewing deposits, foreclosure penalties, and “optional” add-ons that are pre-ticked.

Most customers cannot pause the meeting, re-read 30 pages, and push back in the language they actually speak. SignSafe is built for that moment.

## What SignSafe does

1. Accepts a real PDF upload, pasted contract text, or one of three one-click Indian sample documents.
2. Flags hidden fees, bundled products, auto-renewals, and signature boxes that can be skipped or questioned.
3. Shows a structured risk report: verdict badge (`DON'T SIGN YET` / `WATCH OUT` / `SAFE`), estimated hidden cost in ₹, clause citations, signature-box checklist, and a draft pushback email.
4. Runs a Token Factory second-opinion pass and shows where Sarvam 105B and an open-weight model agree.
5. Lets the user record, or play a sample, of what the agent verbally promised, then marks matches vs contradictions.
6. Speaks an urgent warning in any of the 10 Indian languages or English, with a choice of persona.
7. Answers follow-up questions by voice or text, grounded in the analysed document.
8. Offers Content Studio localized warning previews, a reviewer / pushback drafter, and optional Talk to SignSafe when Voice Agents IDs are set.

### One-click samples

1. **Bank Salary Account Opening Kit (28 pages)** — hidden bundled Demat & Trading Account on pages 14–19, ₹750/yr AMC, SMS alert charges, and a 10-box signature map.
2. **Health Insurance Renewal Policy** — room-rent sub-limit, co-pay clause, and waiting-period fine print.
3. **Bengaluru Residential Rental Agreement** — 10% auto-escalation, one-month painting deduction, and asymmetric notice period.

## Supported languages

SignSafe supports **10 Indian languages + English** in the frontend, backend client, and this README:

| Language | Code | Speech | Translation |
| --- | --- | --- | --- |
| English | `en-IN` | Yes | Mayura |
| Hindi | `hi-IN` | Yes | Mayura |
| Tamil | `ta-IN` | Yes | Mayura |
| Telugu | `te-IN` | Yes | Mayura |
| Kannada | `kn-IN` | Yes | Mayura |
| Malayalam | `ml-IN` | Yes | Mayura |
| Marathi | `mr-IN` | Yes | Mayura |
| Gujarati | `gu-IN` | Yes | Mayura |
| Bengali | `bn-IN` | Yes | Mayura |
| Punjabi | `pa-IN` | Yes | Mayura |
| Odia | `od-IN` | Yes | Mayura |

Sample warnings, summaries, and the language selector use native script for every Indian language. Dictate and Dubbing send Odia as `or-IN`; the rest of SignSafe keeps `od-IN`.

## Sarvam AI products in the user journey

| Product | SignSafe step |
| --- | --- |
| **Document AI (Sarvam Vision)** | Live PDF upload is parsed with Document AI (`sarvam-vision-v1`). Demo Mode and failed live parses fall back to `unpdf` so scans stay instant. |
| **Sarvam 105B** | First-pass contract analysis, follow-up answers, and structured risk JSON. |
| **Sarvam Prism** | Clause-level hidden-fee, bundled-product, and risk scoring on the top flagged clauses. |
| **Token Factory** | Second-opinion audit on `POST /v2/chat/completions` with an open-weight model such as GLM, DeepSeek, or Qwen. The UI shows agreements on hidden fees / bundled products plus extra clauses. |
| **Saaras** | Fallback speech-to-text for live voice questions if Dictate is unavailable. |
| **Dictate** | Transcribes a verbal promise or voice question, keeps terms such as Demat, AMC, NACH, and co-pay, and uses `output_rules` to structure spoken promises. |
| **Mayura / Sarvam Translate** | Localizes summaries, warnings, and pushback drafts into the selected language. |
| **Bulbul / Sarvam TTS** | Speaks urgent warnings. Default model `bulbul:v3`, with 500-character chunking. |
| **Content Studio** | Localized dubbed warning clips across the 10 Indian languages, plus personal voice warnings from a 10–15s clone sample. Live dubbing and cloning stay behind the passcode. |
| **Managed Agents / Cowork** | Multi-step SignSafe Reviewer & Pushback Drafter that checks RBI / IRDAI / rental norms and writes a ready-to-copy note. |
| **Voice Agents** | Optional “Talk to SignSafe” browser walkthrough. Hidden until `SARVAM_VOICE_WORKSPACE_KEY`, `SARVAM_VOICE_ORG_ID`, `SARVAM_VOICE_WORKSPACE_ID`, and `SARVAM_VOICE_APP_ID` are set. |

## Architecture

The product runs as a Next.js App Router app. The browser talks to same-origin API routes:

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/status` | Demo vs live mode, language list, Voice Agents readiness |
| `POST` | `/api/analyze` | PDF / text / sample analysis, Document AI in live PDF uploads, Token Factory second opinion |
| `POST` | `/api/audio` | Spoken warning in the selected language and persona |
| `POST` | `/api/qa` | Follow-up question by text or voice |
| `POST` | `/api/dictate` | Verbal promise vs written fine print |
| `POST` | `/api/studio` | Content Studio dubbing preview or personal voice warning |
| `POST` | `/api/reviewer` | Managed Agents reviewer and pushback draft |
| `POST` | `/api/voice-session` | Optional Voice Agents session bootstrap |
| `GET/POST` | `/api/voice-runtime/*` | Server proxy so the Voice Agents key never reaches the browser |

The Day 1 AWS SAM backend remains in `backend/` and `infrastructure/` for the later serverless path.

```mermaid
flowchart LR
  UI[Next.js UI] --> Analyze["/api/analyze"]
  UI --> Audio["/api/audio"]
  UI --> QA["/api/qa"]
  UI --> Dictate["/api/dictate"]
  UI --> Studio["/api/studio"]
  UI --> Reviewer["/api/reviewer"]
  Analyze --> Local[PDF text + demo reports]
  Analyze --> Sarvam[Sarvam AI]
  Audio --> Sarvam
  QA --> Sarvam
  Dictate --> Sarvam
  Studio --> Sarvam
  Reviewer --> Agents[Managed Agents]
  Audio --> Browser[Browser speech fallback]
```

Public visitors stay in Demo Mode even if `SARVAM_API_KEY` is present. Live Sarvam calls require `SIGNSAFE_LIVE_PASSCODE` and an unlock through the UI, `x-signsafe-passcode`, or the HttpOnly session cookie. After unlock, the routes call:

- Document AI Parse for live PDF uploads, with automatic `unpdf` fallback
- Sarvam 105B `/chat/completions` for analysis and answers
- Token Factory `/v2/chat/completions` for the second-opinion pass
- Sarvam Prism for clause risk scoring
- Dictate `/v2/dictate` for verbal promises and voice questions
- Mayura `/translate`
- Sarvam TTS via `/text-to-speech`, configured with `SARVAM_TTS_MODEL` (default `bulbul:v3`), 500-character chunking, and a 90s timeout
- Saaras `/speech-to-text` if Dictate cannot transcribe a voice question
- Content Studio `/dubbing/jobs`, `/voices/create`, and `/voices/clone`
- Managed Agents at `https://chat.sarvamclaw.sarvam.ai/v2/agents`

Interactive Demo Mode still scans PDFs and pasted text, extracts clauses, serves pre-translated warnings in 10 Indian languages and English, answers Q&A, shows pre-computed second-opinion / Dictate / reviewer / Content Studio results, and plays audio with browser speech synthesis. It never calls Sarvam.

The API routes enforce raw body-size caps before JSON parsing, per-IP sliding windows, and a global daily cap of 150 live Sarvam calls. Those counters live in the app database so they survive restarts. Content Studio live dubbing is billed per second, so it uses the same passcode, rate-limit, daily-cap, and body-size guardrails.

## Repository layout

```
backend/                 Python 3.11 Lambda code
  sarvam_client.py       Sarvam SDK wrapper and language list
  handlers/              Analyze, audio, and voice Q&A Lambdas
frontend/                Next.js App Router web app
  src/app/api/           Analyze, audio, Q&A, Dictate, Studio, reviewer
  src/lib/               Samples, languages, demo reports, Sarvam clients
  src/components/        Second opinion, Dictate, Studio, reviewer panels
infrastructure/
  template.yaml          AWS SAM template
```

## Setup and local development

### Prerequisites

- Node.js 20+
- Python 3.11+
- Optional: a Sarvam AI API key for live mode

### Frontend (web app)

```bash
cd frontend
cp .env.example .env.local
# optional: set SARVAM_API_KEY in .env.local for live Sarvam calls
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Leave `SARVAM_API_KEY` empty to use Interactive Demo Mode. To enable live mode locally, set both `SARVAM_API_KEY` and `SIGNSAFE_LIVE_PASSCODE`, then unlock from the UI.

Talk to SignSafe stays hidden until all four Voice Agents variables are set: `SARVAM_VOICE_WORKSPACE_KEY`, `SARVAM_VOICE_ORG_ID`, `SARVAM_VOICE_WORKSPACE_ID`, and `SARVAM_VOICE_APP_ID`.

Production build:

```bash
cd frontend
npm run build
npm start
```

### Backend syntax check

```bash
python3 -m py_compile backend/sarvam_client.py backend/aws_utils.py \
  backend/handlers/analyze_document.py backend/handlers/generate_audio.py \
  backend/handlers/voice_qa.py
```

`SARVAM_TTS_MODEL` defaults to `bulbul:v3`. Keep real keys in environment variables or `.env`; do not commit them.

### AWS SAM (optional)

The template still defines API Gateway, three Lambdas, the audio SQS queue, the documents bucket, and the DynamoDB table. The web demo does not require a SAM deploy.

```bash
sam build -t infrastructure/template.yaml
```

## Hackathon roadmap

| Day | Date | Focus |
| --- | --- | --- |
| Day 1 | 25 Dec | Repository scaffold, Sarvam client, SAM template, UI shell |
| Day 2 | 26 Dec | Working Next.js app, sample documents, risk report, 10 Indian languages + English audio, Q&A, demo mode |
| Day 3 | 27 Dec | Remaining Sarvam products: Document AI in the live Next.js path, Token Factory second opinion, Dictate, Content Studio, Managed Agents reviewer, env-gated Voice Agents |
| Day 4 | 28–30 Dec | End-to-end demo in Indian languages, polish, and submission |

## License

To be decided.
