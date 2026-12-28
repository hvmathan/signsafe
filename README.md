# SignSafe

**SignSafe** reads dense Indian bank kits, insurance renewals, and leases, flags hidden charges and signature boxes you can skip, and helps you push back before you sign.

[Live demo](https://signsafe.apps.grok.bot) · [YouTube walkthrough](https://youtu.be/hF4OwscP-dc)

![Sarvam AI 11 Products](https://img.shields.io/badge/Sarvam%20AI-11%20Products-0f766e)
![11 Languages](https://img.shields.io/badge/Languages-11-b45309)
![AWS Mumbai Serverless](https://img.shields.io/badge/AWS-Mumbai%20Serverless-1d4ed8)
![CI](https://github.com/hvmathan/signsafe/actions/workflows/ci.yml/badge.svg)
![MIT License](https://img.shields.io/badge/License-MIT-111827)

When `SARVAM_API_KEY` is set, judges and public visitors can run live Sarvam scans by default. Demo Mode stays one click away. Live calls are protected by per-IP rate limits, a 150-call daily cap, and request size caps. `SIGNSAFE_LIVE_PASSCODE` locks live calls only when `SIGNSAFE_REQUIRE_LIVE_PASSCODE=true`.

## Try it in 60 seconds (for judges)

1. Open [https://signsafe.apps.grok.bot](https://signsafe.apps.grok.bot). The first screen is in English.
2. Click **Judge Demo (60s)** or the **Bank Salary Account Opening Kit** sample.
3. Read the verdict and hidden yearly cost. On a phone, the page scrolls to the Risk Report after the scan.
4. Click a flagged clause to jump to the highlighted line in the scanned text. Tick the push-back checklist and watch **₹ Saved If You Push Back** update.
5. Open **Under the Hood: Sarvam AI Pipeline** to see each stage, Demo vs Live, and latency in ms. Live stages run for visitors when the server key is configured.
6. Review the Token Factory second opinion, load the sample Dictate promise, play a warning in another Indian language, and copy the pushback draft.
7. Inspect **Talk to SignSafe (Voice Agent)** in Demo Walkthrough mode, and open the **AWS Mumbai Serverless** pill for the deployed backend.

Use the **Demo Mode** button for instant local samples. If the microphone is denied, Dictate falls back to the sample voice note instead of a hard error. If the daily live cap is reached, SignSafe falls back to Demo Mode and shows a notice.

## The problem

People in India are routinely handed 25–30 page bank account opening kits, insurance policies, loan agreements, or leases with 10+ signature boxes. The pages are dense, bilingual, and designed to be signed quickly at a branch desk.

A common salary-account story: you came in to open a savings account for your pay credit. Buried in the kit is a trading / demat consent. If you sign every box, the bank can open a bundled brokerage account with annual maintenance charges you never asked for. Similar traps show up as insurance riders, auto-renewing deposits, foreclosure penalties, and “optional” add-ons that are pre-ticked.

## What SignSafe does

1. Accepts a real PDF upload, pasted contract text, or one of three one-click Indian sample documents.
2. Flags hidden fees, bundled products, auto-renewals, and signature boxes that can be skipped or questioned.
3. Shows a structured risk report with clause highlighting, a running ₹ Saved counter, and a signature-box checklist.
4. Runs a Token Factory second-opinion pass and shows where Sarvam 105B and an open-weight model agree.
5. Compares a verbal promise with the written contract.
6. Speaks an urgent warning in any of the 10 Indian languages or English.
7. Answers follow-up questions, offers Content Studio previews, a reviewer / pushback drafter, and an inspectable Voice Agent walkthrough.

### One-click samples

1. **Bank Salary Account Opening Kit (28 pages)** — hidden bundled Demat & Trading Account on pages 14–19, ₹750/yr AMC, SMS alert charges, and a 10-box signature map.
2. **Health Insurance Renewal Policy** — room-rent sub-limit, co-pay clause, and waiting-period fine print.
3. **Bengaluru Residential Rental Agreement** — 10% auto-escalation, one-month painting deduction, and asymmetric notice period.

## Supported languages

SignSafe supports **10 Indian languages + English**:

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

The first load defaults to English (`en-IN`). Sample warnings, summaries, and the language selector use native script for every Indian language. Dictate and Dubbing send Odia as `or-IN`; the rest of SignSafe keeps `od-IN`.

## Sarvam AI product depth

| Product | Feature | Files |
| --- | --- | --- |
| **Document AI (Sarvam Vision)** | Live PDF parse with `sarvam-vision-v1`, `unpdf` fallback | `frontend/src/lib/sarvam-suite.ts`, `frontend/src/app/api/analyze/route.ts` |
| **Sarvam 105B** | Structured legal risk analysis and grounded answers | `frontend/src/lib/sarvam.ts`, `frontend/src/app/api/analyze/route.ts`, `frontend/src/app/api/qa/route.ts` |
| **Sarvam Prism** | Clause-level risk scoring on the top flagged clauses | `frontend/src/lib/sarvam.ts`, `frontend/src/app/api/analyze/route.ts` |
| **Token Factory** | Second-opinion audit against the primary risk read | `frontend/src/lib/sarvam-suite.ts`, `frontend/src/components/SuitePanels.tsx` |
| **Saaras** | Speech-to-text fallback for live voice questions | `frontend/src/lib/sarvam.ts`, `frontend/src/app/api/qa/route.ts` |
| **Dictate** | Verbal promise vs written contract | `frontend/src/app/api/dictate/route.ts`, `frontend/src/components/SuitePanels.tsx` |
| **Mayura / Sarvam Translate** | Localized summaries, warnings, and pushback drafts | `frontend/src/lib/sarvam.ts`, `frontend/src/lib/demo-i18n.ts` |
| **Bulbul / Sarvam TTS** | Spoken warnings. Default model `bulbul:v3` | `frontend/src/lib/sarvam.ts`, `frontend/src/app/api/audio/route.ts` |
| **Content Studio** | Localized dubbing previews and optional voice clone | `frontend/src/app/api/studio/route.ts`, `frontend/src/components/SuitePanels.tsx` |
| **Managed Agents / Cowork** | Reviewer steps and pushback kit | `frontend/src/app/api/reviewer/route.ts`, `frontend/src/components/SuitePanels.tsx` |
| **Voice Agents** | Talk to SignSafe. Demo Walkthrough is always visible; live telephony/WebRTC needs `SARVAM_VOICE_*` | `frontend/src/app/api/voice-session/route.ts`, `frontend/src/components/SuitePanels.tsx` |

## Measured eval results

`npm run eval` scores the local analyser against labelled traps in `evals/ground-truth.json`. These numbers are from the latest run of that script:

| Metric | Result |
| --- | --- |
| Documents | 7 |
| Traps detected | 20 / 20 |
| Traps missed | 0 |
| False alarms | 0 |
| Verdict accuracy | 7 / 7 |
| Trap recall | 1.000 |
| ₹ exposure mean absolute error | ₹0 across 5 labelled documents |

The five rupee-labelled documents are the three samples, the pasted salary-kit variant, and the safe receipt. Heuristic edge cases can flag a trap without extracting a yearly rupee total. Full per-document output is in `evals/results.txt`.

## Checkpoint 3 first-time user fixes

| Fix | What a first-time user sees now |
| --- | --- |
| English default UI on first load | The language selector starts on English (`en-IN`) instead of Hindi. |
| Mobile auto-scroll to Risk Report after scan | After a sample or upload finishes, the page scrolls to the report so the verdict is not left below the fold. |
| Clean demo fallback on denied mic permissions | If the microphone is blocked, Dictate uses the sample voice note and does not show a red permission error. |

## Architecture

```mermaid
flowchart LR
  Browser[Next.js UI] --> API[Next.js API routes]
  API --> Demo[Demo reports and local PDF text]
  API --> Sarvam[Sarvam AI pipeline]
  Sarvam --> DocAI[Document AI]
  Sarvam --> LLM[Sarvam 105B]
  Sarvam --> Prism[Sarvam Prism]
  Sarvam --> Factory[Token Factory]
  Sarvam --> Dictate[Dictate / Saaras]
  Sarvam --> Translate[Mayura]
  Sarvam --> TTS[Bulbul TTS]
  Sarvam --> Studio[Content Studio]
  Sarvam --> Agents[Managed Agents]
  Sarvam --> Voice[Voice Agents]
  API --> Health["/api/backend-health"]
  Health --> APIGW[API Gateway ap-south-1]
  APIGW --> AnalyzeL[Analyze Lambda]
  APIGW --> AudioL[Audio Lambda]
  APIGW --> QAL[Voice Q&A Lambda]
  AnalyzeL --> S3[S3 documents]
  AnalyzeL --> DDB[DynamoDB]
  AudioL --> SQS[SQS audio queue]
```

The web app is a Next.js App Router project. The browser talks to same-origin API routes. The deployed AWS Mumbai backend is `signsafe-backend` at `https://9jar5g3v43.execute-api.ap-south-1.amazonaws.com/Prod`.

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/status` | Demo vs live mode, language list, Voice Agents readiness |
| `GET` | `/api/backend-health` | Read-only Mumbai backend connectivity check |
| `POST` | `/api/analyze` | PDF / text / sample analysis, pipeline trace, second opinion |
| `POST` | `/api/audio` | Spoken warning in the selected language and persona |
| `POST` | `/api/qa` | Follow-up question by text or voice |
| `POST` | `/api/dictate` | Verbal promise vs written fine print |
| `POST` | `/api/studio` | Content Studio dubbing preview or personal voice warning |
| `POST` | `/api/reviewer` | Managed Agents reviewer and pushback draft |
| `POST` | `/api/voice-session` | Voice Agents session bootstrap |
| `GET/POST` | `/api/voice-runtime/*` | Server proxy so the Voice Agents key never reaches the browser |

## Known limits and security / cost controls

- Live Sarvam scans are open to judges and visitors when `SARVAM_API_KEY` is configured. The UI also has a Demo Mode toggle and one-click samples.
- `SIGNSAFE_LIVE_PASSCODE` is optional. Live calls lock only when `SIGNSAFE_REQUIRE_LIVE_PASSCODE=true` and the passcode is set. `GET /api/status` does not accept a passcode header.
- Passcode checks, when the optional lock is on, use a timing-safe comparison. Unlock attempts are rate-limited.
- Live scans are limited to 5 per hour per IP. Other live routes keep their own per-IP windows.
- API routes enforce raw body-size caps before JSON parsing and a global daily cap of 150 live Sarvam calls. Counters live in the app database so they survive restarts.
- If the daily cap is reached or an upstream Sarvam call fails, SignSafe falls back to Demo Mode and shows a notice.
- Content Studio live dubbing uses the same rate-limit, daily-cap, and body-size guardrails.
- Demo Mode never calls Sarvam. Heuristic scans of unseen documents can flag a clause without a rupee total.
- Talk to SignSafe live telephony needs all four `SARVAM_VOICE_*` variables. Without them, judges still see the Demo Walkthrough card.
- The Mumbai health check is read-only, uses a fixed URL, and degrades if the API does not answer.

## Setup and local development

### Prerequisites

- Node.js 20+
- Python 3.11+
- Optional: a Sarvam AI API key for live mode

### Frontend

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Leave `SARVAM_API_KEY` empty to use Interactive Demo Mode. Set `SARVAM_API_KEY` to open live Sarvam scans. To turn the optional lock back on, set `SIGNSAFE_REQUIRE_LIVE_PASSCODE=true` and `SIGNSAFE_LIVE_PASSCODE`.

```bash
npm run lint
npm run typecheck
npm test
npm run eval
npm run build
```

From the repo root, `npm run eval` runs the same benchmark.

### Backend syntax check

```bash
python3 -m py_compile backend/sarvam_client.py backend/aws_utils.py \
  backend/handlers/analyze_document.py backend/handlers/generate_audio.py \
  backend/handlers/voice_qa.py
```

`SARVAM_TTS_MODEL` defaults to `bulbul:v3`. Keep real keys in environment variables. Do not commit them.

### AWS SAM

The template defines API Gateway, three Lambdas, the audio SQS queue, the documents bucket, and the DynamoDB table in `ap-south-1`.

```bash
sam build -t infrastructure/template.yaml
```

## Repository layout

```
backend/                 Python Lambda code and Sarvam client
evals/                   Ground-truth traps, eval runner, measured results
frontend/                Next.js App Router web app
  src/app/api/           Analyze, audio, Q&A, Dictate, Studio, reviewer, health
  src/components/        Risk workbench, judge tour, suite panels
  tests/                 Core parsing, language default, and route checks
infrastructure/
  template.yaml          AWS SAM template for Mumbai
.github/workflows/ci.yml Lint, typecheck, tests, eval, and production build
```

## License

MIT. See [LICENSE](LICENSE).
