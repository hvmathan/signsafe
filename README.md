# SignSafe

**SignSafe** is a multilingual AI fine-print and hidden-charge detector for the Sarvam Year-End Hackathon (25–30 December 2026). It reads dense Indian paperwork, flags fees and clauses people usually miss, answers follow-up questions by voice, and speaks urgent warnings aloud.

> Status: Day 1 scaffold. The API contract, Sarvam client, AWS SAM template, and Next.js UI shell are in place. Nothing is deployed yet.

## The problem

People in India are routinely handed 25–30 page bank account opening kits, insurance policies, loan agreements, or leases with 10+ signature boxes. The pages are dense, bilingual, and designed to be signed quickly at a branch desk.

A common salary-account story: you came in to open a savings account for your pay credit. Buried in the kit is a trading / demat consent. If you sign every box, the bank can open a bundled brokerage account with annual maintenance charges you never asked for. Similar traps show up as insurance riders, auto-renewing deposits, foreclosure penalties, and “optional” add-ons that are pre-ticked.

Most customers cannot pause the meeting, re-read 30 pages, and push back in the language they actually speak. SignSafe is built for that moment.

## What SignSafe does

1. Parses a PDF or scan, including Indic text and tables.
2. Flags hidden fees, bundled products, auto-renewals, and signature boxes that can be skipped or questioned.
3. Scores clause risk and drafts a short pushback email.
4. Lets you ask follow-ups by voice, such as “which signature boxes can I skip?”
5. Reads urgent warnings out loud in Indian languages.

## Architecture

```mermaid
flowchart LR
  FE[Next.js frontend] --> APIGW[API Gateway]
  APIGW --> L1[Analyze Lambda]
  APIGW --> L3[Voice Q&A Lambda]
  L1 --> SQS[SQS audio queue]
  SQS --> L2[Generate audio Lambda]
  L1 --> S3[(S3 documents and audio)]
  L2 --> S3
  L3 --> S3
  L1 --> DDB[(DynamoDB reports)]
  L2 --> DDB
  L3 --> DDB
  L1 --> SARVAM[Sarvam AI]
  L2 --> SARVAM
  L3 --> SARVAM
```

Flow:

1. The frontend uploads a document to API Gateway.
2. The analyze Lambda stores the file in S3, parses it, writes the report to DynamoDB, and enqueues warning text.
3. The audio worker chunks each warning, synthesizes speech, and saves clips to S3.
4. Voice Q&A transcribes the question, answers from the stored report, and can speak the reply.

## Sarvam AI products used

| Product | Role in SignSafe |
| --- | --- |
| Document AI (Sarvam Vision) | Parse PDFs and scans into structured Markdown |
| Sarvam 105B | Clause and hidden-charge analysis, plus follow-up answers |
| Sarvam Prism | Calibrated clause risk scoring |
| Text-to-Speech | Speak urgent warnings and answers. Configured with `SARVAM_TTS_MODEL` and served by Sarvam's latest TTS model |
| Saaras Speech-to-Text | Transcribe voice questions |
| Mayura Translate | Move warnings and answers into the user's language |

## Repository layout

```
backend/                 Python 3.11 Lambda code
  sarvam_client.py       Sarvam SDK wrapper
  handlers/              Analyze, audio, and voice Q&A Lambdas
  requirements.txt
  .env.example
frontend/                Next.js App Router UI shell
infrastructure/
  template.yaml          AWS SAM template
```

## API contract

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/documents` | Upload `file_base64` or `s3_key`, run parse + analysis |
| `GET` | `/documents/{document_id}` | Fetch status, analysis, and audio clip keys |
| `POST` | `/voice-qa` | Ask a follow-up with `question` or `audio_base64` |

`POST /documents` body:

```json
{
  "filename": "salary-account-kit.pdf",
  "content_type": "application/pdf",
  "file_base64": "<base64>",
  "language": "hi-IN"
}
```

## Setup and local development

### Prerequisites

- Python 3.11+
- Node.js 20+
- A Sarvam AI API key
- AWS SAM CLI, only when you are ready to run the stack locally

### Backend

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# edit .env and set SARVAM_API_KEY
```

`SARVAM_TTS_MODEL` defaults to `bulbul:v3`. Keep real keys in `.env`; do not commit them.

Syntax check:

```bash
python3 -m py_compile backend/sarvam_client.py backend/aws_utils.py \
  backend/handlers/analyze_document.py backend/handlers/generate_audio.py \
  backend/handlers/voice_qa.py
```

### Frontend

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Set `NEXT_PUBLIC_API_URL` to the API Gateway URL after the backend is running. Until then the page shows the upload and risk-report shell.

### AWS SAM (optional on Day 1)

The template defines API Gateway, three Lambdas, the audio SQS queue, the documents bucket, and the DynamoDB table. Deploy is intentionally left for a later day.

```bash
sam build -t infrastructure/template.yaml
# sam deploy is out of scope for the Day 1 scaffold
```

Pass the Sarvam key as the `SarvamApiKey` parameter. Do not put it in source control.

## Hackathon roadmap

| Day | Date | Focus |
| --- | --- | --- |
| Day 1 | 25 Dec | Repository scaffold, Sarvam client, SAM template, UI shell |
| Day 2 | 26 Dec | Live Document AI parse, 105B analysis, DynamoDB persistence, long-PDF handling |
| Day 3 | 27 Dec | Voice Q&A, spoken warnings, Mayura translation, Prism scoring |
| Day 4 | 28–30 Dec | End-to-end demo in Indian languages, polish, and submission |

## License

To be decided.
