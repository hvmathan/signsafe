# SignSafe

**SignSafe** is a multilingual AI fine-print and hidden-charge detector for the Sarvam Year-End Hackathon (25–30 December 2026). It reads dense Indian paperwork, flags fees and clauses people usually miss, answers follow-up questions by voice, and speaks urgent warnings aloud.

> Status: Day 2 working web app. Public visitors always get Interactive Demo Mode. Live Sarvam calls run only after a server-verified unlock passcode, with durable rate limits and a daily spend cap.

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
4. Speaks an urgent warning in any of the 10 Indian languages or English, with a choice of persona.
5. Answers follow-up questions by voice or text, grounded in the analysed document.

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

Sample warnings, summaries, and the language selector use native script for every Indian language.

## Architecture

Day 2 runs the product as a Next.js App Router app. The browser talks to same-origin API routes:

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/status` | Demo vs live mode and language list |
| `POST` | `/api/analyze` | PDF / text / sample analysis |
| `POST` | `/api/audio` | Spoken warning in the selected language and persona |
| `POST` | `/api/qa` | Follow-up question by text or voice |

The Day 1 AWS SAM backend remains in `backend/` and `infrastructure/` for the later serverless path.

```mermaid
flowchart LR
  UI[Next.js UI] --> Analyze["/api/analyze"]
  UI --> Audio["/api/audio"]
  UI --> QA["/api/qa"]
  Analyze --> Local[PDF text + demo reports]
  Analyze --> Sarvam[Sarvam AI]
  Audio --> Sarvam
  QA --> Sarvam
  Audio --> Browser[Browser speech fallback]
```

Public visitors stay in Demo Mode even if `SARVAM_API_KEY` is present. Live Sarvam calls require `SIGNSAFE_LIVE_PASSCODE` and an unlock through the UI, `x-signsafe-passcode`, or the HttpOnly session cookie. After unlock, the routes call:

- Sarvam 105B ` /chat/completions` for analysis and answers
- Sarvam Prism for clause risk scoring
- Mayura `/translate`
- Sarvam's latest TTS model via `/text-to-speech`, configured with `SARVAM_TTS_MODEL` (default `bulbul:v3`), 500-character chunking, and a 90s timeout
- Saaras `/speech-to-text` for voice questions

Interactive Demo Mode still scans PDFs and pasted text, extracts clauses, serves pre-translated warnings in 10 Indian languages and English, answers Q&A, and plays audio with browser speech synthesis. It never calls Sarvam.

The API routes enforce raw body-size caps before JSON parsing, per-IP sliding windows, and a global daily cap of 150 live Sarvam calls. Those counters live in the app database so they survive restarts.

## Repository layout

```
backend/                 Python 3.11 Lambda code
  sarvam_client.py       Sarvam SDK wrapper and language list
  handlers/              Analyze, audio, and voice Q&A Lambdas
frontend/                Next.js App Router web app
  src/app/api/           Analyze, audio, and Q&A routes
  src/lib/               Samples, languages, demo reports, Sarvam client
infrastructure/
  template.yaml          AWS SAM template
```

## Setup and local development

### Prerequisites

- Node.js 20+
- Python 3.11+
- Optional: a Sarvam AI API key for live mode

### Frontend (Day 2 app)

```bash
cd frontend
cp .env.example .env.local
# optional: set SARVAM_API_KEY in .env.local for live Sarvam calls
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Leave `SARVAM_API_KEY` empty to use Interactive Demo Mode. To enable live mode locally, set both `SARVAM_API_KEY` and `SIGNSAFE_LIVE_PASSCODE`, then unlock from the UI.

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

The template still defines API Gateway, three Lambdas, the audio SQS queue, the documents bucket, and the DynamoDB table. The Day 2 demo does not require a SAM deploy.

```bash
sam build -t infrastructure/template.yaml
```

## Hackathon roadmap

| Day | Date | Focus |
| --- | --- | --- |
| Day 1 | 25 Dec | Repository scaffold, Sarvam client, SAM template, UI shell |
| Day 2 | 26 Dec | Working Next.js app, sample documents, risk report, 10 Indian languages + English audio, Q&A, demo mode |
| Day 3 | 27 Dec | Deeper live Document AI parse, persistence, and longer PDF handling |
| Day 4 | 28–30 Dec | End-to-end demo in Indian languages, polish, and submission |

## License

To be decided.
