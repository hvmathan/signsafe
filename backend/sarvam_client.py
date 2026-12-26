"""Sarvam AI client wrapper for SignSafe.

Covers Document AI parsing, Sarvam 105B clause analysis, Sarvam Prism risk
scoring, Saaras speech-to-text, Mayura translation, and Sarvam's latest TTS
model for spoken warnings.
"""

from __future__ import annotations

import base64
import io
import json
import logging
import os
import re
import time
import zipfile
from typing import Any

import httpx

logger = logging.getLogger(__name__)

DEFAULT_BASE_URL = "https://api.sarvam.ai"
TTS_MAX_CHARS = 500
TTS_TIMEOUT_SECONDS = 90.0
MAYURA_MAX_CHARS = 1000
DOC_PARSE_POLL_SECONDS = 3
DOC_PARSE_TIMEOUT_SECONDS = 180
TERMINAL_DOC_STATUSES = {"completed", "partially_completed", "failed", "rejected"}

SENTENCE_SPLIT_RE = re.compile(r"(?<=[.!?।؟])\s+|\n+")

# 11 Indian languages + English. Assamese is included for text translation.
SUPPORTED_LANGUAGES = (
    {"code": "en-IN", "name": "English", "indian": False, "tts": True, "mayura": True, "translate": True, "stt": True},
    {"code": "hi-IN", "name": "Hindi", "indian": True, "tts": True, "mayura": True, "translate": True, "stt": True},
    {"code": "ta-IN", "name": "Tamil", "indian": True, "tts": True, "mayura": True, "translate": True, "stt": True},
    {"code": "te-IN", "name": "Telugu", "indian": True, "tts": True, "mayura": True, "translate": True, "stt": True},
    {"code": "kn-IN", "name": "Kannada", "indian": True, "tts": True, "mayura": True, "translate": True, "stt": True},
    {"code": "ml-IN", "name": "Malayalam", "indian": True, "tts": True, "mayura": True, "translate": True, "stt": True},
    {"code": "bn-IN", "name": "Bengali", "indian": True, "tts": True, "mayura": True, "translate": True, "stt": True},
    {"code": "gu-IN", "name": "Gujarati", "indian": True, "tts": True, "mayura": True, "translate": True, "stt": True},
    {"code": "mr-IN", "name": "Marathi", "indian": True, "tts": True, "mayura": True, "translate": True, "stt": True},
    {"code": "pa-IN", "name": "Punjabi", "indian": True, "tts": True, "mayura": True, "translate": True, "stt": True},
    {"code": "od-IN", "name": "Odia", "indian": True, "tts": True, "mayura": True, "translate": True, "stt": True},
    {"code": "as-IN", "name": "Assamese", "indian": True, "tts": False, "mayura": False, "translate": True, "stt": True},
)

TTS_LANGUAGE_CODES = {item["code"] for item in SUPPORTED_LANGUAGES if item["tts"]}
TRANSLATE_LANGUAGE_CODES = {item["code"] for item in SUPPORTED_LANGUAGES if item["translate"]}
MAYURA_LANGUAGE_CODES = {item["code"] for item in SUPPORTED_LANGUAGES if item["mayura"]}


def speech_language(language: str) -> str:
    """Return a TTS language code. Assamese falls back to Hindi for speech."""
    if language in TTS_LANGUAGE_CODES:
        return language
    if language == "as-IN":
        return "hi-IN"
    return "hi-IN"


def translate_model_for(language: str) -> str:
    if language in MAYURA_LANGUAGE_CODES:
        return os.environ.get("SARVAM_TRANSLATE_MODEL", "mayura:v1")
    return "sarvam-translate:v1"


class SarvamClientError(RuntimeError):
    """Raised when a Sarvam API call fails or returns unusable output."""


def chunk_text_for_tts(text: str, max_chars: int = TTS_MAX_CHARS) -> list[str]:
    """Split text into TTS-safe chunks of at most ``max_chars`` characters.

    Prefers sentence boundaries, then commas, then whitespace. Never emits an
    empty chunk or a chunk longer than the limit.
    """
    cleaned = re.sub(r"\s+", " ", (text or "").strip())
    if not cleaned:
        return []
    if max_chars < 1:
        raise ValueError("max_chars must be at least 1")

    sentences = [part.strip() for part in SENTENCE_SPLIT_RE.split(cleaned) if part.strip()]
    if not sentences:
        sentences = [cleaned]

    chunks: list[str] = []
    current = ""

    def flush() -> None:
        nonlocal current
        if current:
            chunks.append(current)
            current = ""

    for sentence in sentences:
        pieces = _split_long_span(sentence, max_chars)
        for piece in pieces:
            if not current:
                current = piece
            elif len(current) + 1 + len(piece) <= max_chars:
                current = f"{current} {piece}"
            else:
                flush()
                current = piece
    flush()
    return chunks


def _split_long_span(text: str, max_chars: int) -> list[str]:
    if len(text) <= max_chars:
        return [text]

    parts: list[str] = []
    remaining = text
    while remaining:
        if len(remaining) <= max_chars:
            parts.append(remaining)
            break
        window = remaining[:max_chars]
        split_at = max(window.rfind(", "), window.rfind("; "), window.rfind(" "))
        if split_at < max_chars // 3:
            split_at = max_chars
        piece = remaining[:split_at].strip()
        if not piece:
            piece = remaining[:max_chars]
            split_at = max_chars
        parts.append(piece)
        remaining = remaining[split_at:].lstrip(" ,;")
    return parts


def extract_json_object(text: str) -> dict[str, Any]:
    """Parse a JSON object from a model reply, including fenced markdown."""
    if not text or not text.strip():
        raise SarvamClientError("Model returned an empty analysis response")

    candidate = text.strip()
    fenced = re.search(r"```(?:json)?\s*(\{.*\})\s*```", candidate, re.DOTALL)
    if fenced:
        candidate = fenced.group(1)
    else:
        start = candidate.find("{")
        end = candidate.rfind("}")
        if start != -1 and end != -1 and end > start:
            candidate = candidate[start : end + 1]

    try:
        parsed = json.loads(candidate)
    except json.JSONDecodeError as exc:
        raise SarvamClientError(f"Could not parse analysis JSON: {exc}") from exc

    if not isinstance(parsed, dict):
        raise SarvamClientError("Analysis JSON must be an object")
    return parsed


class SarvamClient:
    """Thin wrapper around the official ``sarvamai`` SDK and REST fallbacks."""

    def __init__(
        self,
        api_key: str | None = None,
        base_url: str | None = None,
        timeout: float = 60.0,
    ) -> None:
        self.api_key = api_key or os.environ.get("SARVAM_API_KEY", "")
        if not self.api_key:
            raise SarvamClientError("SARVAM_API_KEY is not set")

        self.base_url = (
            base_url or os.environ.get("SARVAM_API_BASE_URL") or DEFAULT_BASE_URL
        ).rstrip("/")
        self.timeout = timeout
        self.chat_model = os.environ.get("SARVAM_CHAT_MODEL", "sarvam-105b")
        self.vision_model = os.environ.get("SARVAM_VISION_MODEL", "sarvam-vision")
        self.prism_model = os.environ.get("SARVAM_PRISM_MODEL", "sarvam-prism")
        self.tts_model = os.environ.get("SARVAM_TTS_MODEL", "bulbul:v3")
        self.tts_speaker = os.environ.get("SARVAM_TTS_SPEAKER", "shubh")
        self.stt_model = os.environ.get("SARVAM_STT_MODEL", "saaras:v4")
        self.translate_model = os.environ.get("SARVAM_TRANSLATE_MODEL", "mayura:v1")
        self._sdk = self._build_sdk()

    def _build_sdk(self) -> Any:
        try:
            from sarvamai import SarvamAI
        except ImportError:
            logger.warning("sarvamai SDK is not installed; using REST fallbacks")
            return None
        return SarvamAI(api_subscription_key=self.api_key, timeout=self.timeout)

    def _headers(self) -> dict[str, str]:
        return {
            "api-subscription-key": self.api_key,
            "Authorization": f"Bearer {self.api_key}",
        }

    def parse_document(
        self,
        file_bytes: bytes,
        filename: str = "document.pdf",
        language: str = "en-IN",
        content_type: str = "application/pdf",
    ) -> dict[str, Any]:
        """Parse a PDF or scan with Document AI (Sarvam Vision).

        Uses the current Document AI parse job. Falls back to the older
        document-digitization job flow when the SDK only exposes that client.
        """
        if self._sdk is not None and hasattr(self._sdk, "doc_ai"):
            return self._parse_with_doc_ai(
                file_bytes, filename, language, content_type
            )
        if self._sdk is not None and hasattr(self._sdk, "document_intelligence"):
            return self._parse_with_digitization(file_bytes, filename, language)
        return self._parse_with_doc_ai_rest(
            file_bytes, filename, language, content_type
        )

    def _parse_with_doc_ai(
        self,
        file_bytes: bytes,
        filename: str,
        language: str,
        content_type: str,
    ) -> dict[str, Any]:
        file_obj = io.BytesIO(file_bytes)
        job = self._sdk.doc_ai.parse(
            file=[(filename, file_obj, content_type)],
            language=language,
            output_format="md",
        )
        job_id = getattr(job, "job_id", None) or job.get("job_id")
        status = self._poll_doc_ai(job_id)
        markdown = self._download_doc_ai_markdown(job_id)
        results = None
        try:
            results = self._sdk.doc_ai.get_results(job_id=job_id)
        except Exception as exc:  # noqa: BLE001 - results are optional enrichment
            logger.info("Document AI results unavailable: %s", exc)
        return {
            "job_id": job_id,
            "status": status,
            "markdown": markdown,
            "results": _to_plain(results),
            "model": self.vision_model,
        }

    def _poll_doc_ai(self, job_id: str) -> str:
        deadline = time.time() + DOC_PARSE_TIMEOUT_SECONDS
        status = "pending"
        while time.time() < deadline:
            snapshot = self._sdk.doc_ai.get_status(job_id=job_id)
            status = getattr(snapshot, "status", None) or snapshot.get("status")
            if status in TERMINAL_DOC_STATUSES:
                if status in {"failed", "rejected"}:
                    raise SarvamClientError(f"Document parse {status}: {job_id}")
                return status
            time.sleep(DOC_PARSE_POLL_SECONDS)
        raise SarvamClientError(f"Document parse timed out: {job_id}")

    def _download_doc_ai_markdown(self, job_id: str) -> str:
        download = self._sdk.doc_ai.get_download_url(job_id=job_id)
        url = getattr(download, "url", None) or download.get("url")
        if not url:
            raise SarvamClientError("Document AI did not return a download URL")
        with httpx.Client(timeout=self.timeout) as client:
            response = client.get(url)
            response.raise_for_status()
            return _extract_text_from_download(response.content)

    def _parse_with_digitization(
        self, file_bytes: bytes, filename: str, language: str
    ) -> dict[str, Any]:
        job = self._sdk.document_intelligence.create_job(
            language=language, output_format="md"
        )
        suffix = os.path.splitext(filename)[1] or ".pdf"
        tmp_path = f"/tmp/{getattr(job, 'job_id', 'signsafe')}{suffix}"
        with open(tmp_path, "wb") as handle:
            handle.write(file_bytes)
        job.upload_file(tmp_path)
        job.start()
        status = job.wait_until_complete()
        output_zip = f"/tmp/{getattr(job, 'job_id', 'signsafe')}-output.zip"
        job.download_output(output_zip)
        with open(output_zip, "rb") as handle:
            markdown = _extract_text_from_download(handle.read())
        return {
            "job_id": getattr(job, "job_id", None),
            "status": getattr(status, "job_state", "completed"),
            "markdown": markdown,
            "results": None,
            "model": self.vision_model,
        }

    def _parse_with_doc_ai_rest(
        self,
        file_bytes: bytes,
        filename: str,
        language: str,
        content_type: str,
    ) -> dict[str, Any]:
        with httpx.Client(timeout=self.timeout) as client:
            response = client.post(
                f"{self.base_url}/doc-ai/v1/job/parse",
                headers=self._headers(),
                files={"file": (filename, file_bytes, content_type)},
                data={"language": language, "output_format": "md"},
            )
            response.raise_for_status()
            job = response.json()
            job_id = job["job_id"]

            deadline = time.time() + DOC_PARSE_TIMEOUT_SECONDS
            status = job.get("status", "pending")
            while time.time() < deadline:
                poll = client.get(
                    f"{self.base_url}/doc-ai/v1/job/{job_id}/status",
                    headers=self._headers(),
                )
                poll.raise_for_status()
                status = poll.json().get("status", status)
                if status in TERMINAL_DOC_STATUSES:
                    break
                time.sleep(DOC_PARSE_POLL_SECONDS)
            if status in {"failed", "rejected"}:
                raise SarvamClientError(f"Document parse {status}: {job_id}")
            if status not in TERMINAL_DOC_STATUSES:
                raise SarvamClientError(f"Document parse timed out: {job_id}")

            download = client.get(
                f"{self.base_url}/doc-ai/v1/job/{job_id}/download-url",
                headers=self._headers(),
            )
            download.raise_for_status()
            file_response = client.get(download.json()["url"])
            file_response.raise_for_status()
            markdown = _extract_text_from_download(file_response.content)

        return {
            "job_id": job_id,
            "status": status,
            "markdown": markdown,
            "results": None,
            "model": self.vision_model,
        }

    def analyze_clauses(self, document_text: str, language: str = "en-IN") -> dict[str, Any]:
        """Ask Sarvam 105B for structured hidden-charge and clause analysis."""
        system_prompt = (
            "You are SignSafe, a careful reviewer of Indian bank, insurance, loan, "
            "and lease paperwork. Find hidden fees, bundled products, auto-renewals, "
            "and signature boxes a customer can skip or question. Reply with JSON only."
        )
        user_prompt = f"""
Analyse this document and return a JSON object with this shape:
{{
  "risk_level": "low" | "medium" | "high" | "critical",
  "summary": "plain-language overview",
  "hidden_fees": [{{"name": "", "amount": "", "clause": "", "why_it_matters": ""}}],
  "bundled_products": [{{"name": "", "clause": "", "opt_out": ""}}],
  "signature_boxes": [{{"label": "", "page": 0, "required": true, "can_skip": false, "warning": ""}}],
  "risky_clauses": [{{"title": "", "text": "", "risk": "low|medium|high|critical"}}],
  "warnings_for_speech": ["short urgent warning sentences"],
  "pushback_email": {{"subject": "", "body": ""}}
}}

Preferred reply language: {language}

Document:
{document_text[:120000]}
""".strip()

        content = self.chat_completion(
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.1,
        )
        analysis = extract_json_object(content)
        analysis.setdefault("risk_level", "medium")
        analysis.setdefault("hidden_fees", [])
        analysis.setdefault("bundled_products", [])
        analysis.setdefault("signature_boxes", [])
        analysis.setdefault("risky_clauses", [])
        analysis.setdefault("warnings_for_speech", [])
        analysis.setdefault("pushback_email", {"subject": "", "body": ""})
        return analysis

    def chat_completion(
        self,
        messages: list[dict[str, str]],
        temperature: float = 0.2,
        max_tokens: int = 4096,
    ) -> str:
        """Call Sarvam 105B chat completions and return the assistant text."""
        if self._sdk is not None:
            try:
                if hasattr(self._sdk.chat, "completions_v2"):
                    response = self._sdk.chat.completions_v2(
                        model=self.chat_model,
                        messages=messages,
                        temperature=temperature,
                        max_tokens=max_tokens,
                    )
                else:
                    response = self._sdk.chat.completions(
                        model=self.chat_model,
                        messages=messages,
                        temperature=temperature,
                        max_tokens=max_tokens,
                    )
                return _choice_content(response)
            except TypeError:
                logger.info("SDK chat signature mismatch; using REST chat completions")
            except Exception as exc:  # noqa: BLE001
                logger.info("SDK chat call failed, trying REST: %s", exc)

        payload = {
            "model": self.chat_model,
            "messages": messages,
            "temperature": temperature,
            "max_tokens": max_tokens,
        }
        data = self._post_json("/v1/chat/completions", payload)
        return data["choices"][0]["message"]["content"]

    def score_clause_risk(self, clause_text: str) -> dict[str, Any]:
        """Score a clause with Sarvam Prism on the Decisions API."""
        questions = {
            "hidden_fee": {
                "type": "noul",
                "instructions": "Does this clause hide a fee, charge, or paid add-on?",
            },
            "bundled_product": {
                "type": "noul",
                "instructions": "Does this clause bundle an extra product the customer may not want?",
            },
            "risk": {
                "type": "score",
                "instructions": "Rate how risky this clause is for a retail customer in India.",
                "criteria": ["low", "medium", "high", "critical"],
            },
        }

        if self._sdk is not None and hasattr(self._sdk, "decisions"):
            response = self._sdk.decisions.create(
                model=self.prism_model,
                state=clause_text,
                questions=questions,
            )
            return _normalize_prism_response(response)

        data = self._post_json(
            "/v2/systemone",
            {
                "model": self.prism_model,
                "state": clause_text,
                "questions": questions,
            },
        )
        return _normalize_prism_response(data)

    def synthesize_speech(
        self,
        text: str,
        language_code: str = "hi-IN",
        speaker: str | None = None,
    ) -> bytes:
        """Synthesize one TTS chunk with Sarvam's latest TTS model.

        Callers should pass text already limited by ``chunk_text_for_tts``.
        """
        if len(text) > TTS_MAX_CHARS:
            raise SarvamClientError(
                f"TTS chunk is {len(text)} characters; limit is {TTS_MAX_CHARS}"
            )

        speaker_name = speaker or self.tts_speaker
        if self._sdk is not None:
            audio = self._tts_via_sdk(text, language_code, speaker_name)
            if audio:
                return audio

        payload = {
            "text": text,
            "inputs": [text],
            "target_language_code": language_code,
            "language_code": language_code,
            "speaker": speaker_name,
            "model": self.tts_model,
            "enable_preprocessing": True,
        }
        data = self._post_json("/text-to-speech", payload, timeout=TTS_TIMEOUT_SECONDS)
        return _decode_tts_audio(data)

    def _tts_via_sdk(self, text: str, language_code: str, speaker: str) -> bytes | None:
        kwargs_common = {
            "text": text,
            "speaker": speaker,
            "model": self.tts_model,
            "enable_preprocessing": True,
            "request_options": {"timeout_in_seconds": TTS_TIMEOUT_SECONDS},
        }
        for language_key in ("target_language_code", "language_code"):
            try:
                response = self._sdk.text_to_speech.convert(
                    **{language_key: language_code},
                    **kwargs_common,
                )
                return _decode_tts_audio(response)
            except TypeError:
                continue
            except Exception as exc:  # noqa: BLE001
                logger.info("SDK TTS call failed (%s): %s", language_key, exc)
                return None
        return None

    def synthesize_speech_chunks(
        self, text: str, language_code: str = "hi-IN"
    ) -> list[bytes]:
        return [
            self.synthesize_speech(chunk, language_code=language_code)
            for chunk in chunk_text_for_tts(text)
        ]

    def transcribe_audio(
        self,
        audio_bytes: bytes,
        filename: str = "question.wav",
        language_code: str | None = None,
        content_type: str = "audio/wav",
    ) -> dict[str, Any]:
        """Transcribe a short voice question with Saaras."""
        if self._sdk is not None:
            try:
                file_obj = io.BytesIO(audio_bytes)
                file_obj.name = filename
                kwargs: dict[str, Any] = {
                    "file": file_obj,
                    "model": self.stt_model,
                    "mode": "transcribe",
                }
                if language_code:
                    kwargs["language_code"] = language_code
                response = self._sdk.speech_to_text.transcribe(**kwargs)
                return {
                    "transcript": getattr(response, "transcript", "") or "",
                    "language_code": getattr(response, "language_code", language_code),
                }
            except Exception as exc:  # noqa: BLE001
                logger.info("SDK speech-to-text failed, trying REST: %s", exc)

        files = {"file": (filename, audio_bytes, content_type)}
        data = {"model": self.stt_model, "mode": "transcribe"}
        if language_code:
            data["language_code"] = language_code
        with httpx.Client(timeout=self.timeout) as client:
            response = client.post(
                f"{self.base_url}/speech-to-text",
                headers=self._headers(),
                files=files,
                data=data,
            )
            response.raise_for_status()
            payload = response.json()
        return {
            "transcript": payload.get("transcript", ""),
            "language_code": payload.get("language_code", language_code),
        }

    def translate_text(
        self,
        text: str,
        target_language_code: str,
        source_language_code: str = "auto",
    ) -> str:
        """Translate short text with Mayura."""
        model = translate_model_for(target_language_code)
        max_chars = MAYURA_MAX_CHARS if target_language_code in MAYURA_LANGUAGE_CODES else 2000
        snippet = text[:max_chars]
        if target_language_code not in MAYURA_LANGUAGE_CODES and source_language_code == "auto":
            source_language_code = "en-IN"
        if self._sdk is not None:
            try:
                response = self._sdk.text.translate(
                    input=snippet,
                    source_language_code=source_language_code,
                    target_language_code=target_language_code,
                    model=model,
                    mode="formal",
                )
                return getattr(response, "translated_text", "") or snippet
            except TypeError:
                response = self._sdk.text.translate(
                    input=snippet,
                    source_language_code=source_language_code,
                    target_language_code=target_language_code,
                    model=model,
                )
                return getattr(response, "translated_text", "") or snippet
            except Exception as exc:  # noqa: BLE001
                logger.info("SDK translate failed, trying REST: %s", exc)

        data = self._post_json(
            "/translate",
            {
                "input": snippet,
                "source_language_code": source_language_code,
                "target_language_code": target_language_code,
                "model": model,
                "mode": "formal",
            },
        )
        return data.get("translated_text") or snippet

    def answer_question(
        self,
        question: str,
        analysis: dict[str, Any],
        document_excerpt: str = "",
        language: str = "en-IN",
    ) -> str:
        """Answer a follow-up question about a previously analysed document."""
        messages = [
            {
                "role": "system",
                "content": (
                    "You are SignSafe. Answer only from the analysed document. "
                    "Be concrete about signature boxes, fees, and bundled products. "
                    f"Reply in {language}."
                ),
            },
            {
                "role": "user",
                "content": (
                    f"Analysis JSON:\n{json.dumps(analysis, ensure_ascii=False)[:20000]}\n\n"
                    f"Document excerpt:\n{document_excerpt[:20000]}\n\n"
                    f"Question: {question}"
                ),
            },
        ]
        return self.chat_completion(messages=messages, temperature=0.2, max_tokens=1024)

    def _post_json(
        self, path: str, payload: dict[str, Any], timeout: float | None = None
    ) -> dict[str, Any]:
        with httpx.Client(timeout=timeout or self.timeout) as client:
            response = client.post(
                f"{self.base_url}{path}",
                headers={**self._headers(), "Content-Type": "application/json"},
                json=payload,
            )
            response.raise_for_status()
            return response.json()


def _choice_content(response: Any) -> str:
    if isinstance(response, dict):
        return response["choices"][0]["message"]["content"]
    choices = getattr(response, "choices", None) or []
    if not choices:
        raise SarvamClientError("Chat completion returned no choices")
    message = getattr(choices[0], "message", None)
    content = getattr(message, "content", None) if message is not None else None
    if not content:
        raise SarvamClientError("Chat completion returned empty content")
    return content


def _decode_tts_audio(payload: Any) -> bytes:
    if isinstance(payload, (bytes, bytearray)):
        return bytes(payload)
    audios = None
    if isinstance(payload, dict):
        audios = payload.get("audios") or payload.get("audio")
    else:
        audios = getattr(payload, "audios", None) or getattr(payload, "audio", None)
    if isinstance(audios, list) and audios:
        first = audios[0]
        if isinstance(first, (bytes, bytearray)):
            return bytes(first)
        return base64.b64decode(first)
    if isinstance(audios, str):
        return base64.b64decode(audios)
    raise SarvamClientError("TTS response did not include audio")


def _extract_text_from_download(content: bytes) -> str:
    if content[:2] == b"PK":
        with zipfile.ZipFile(io.BytesIO(content)) as archive:
            texts: list[str] = []
            for name in archive.namelist():
                if name.endswith("/"):
                    continue
                raw = archive.read(name)
                if name.lower().endswith((".md", ".html", ".json", ".txt")):
                    texts.append(raw.decode("utf-8", errors="replace"))
            if texts:
                return "\n\n".join(texts)
    return content.decode("utf-8", errors="replace")


def _normalize_prism_response(response: Any) -> dict[str, Any]:
    answers = getattr(response, "answers", None)
    if answers is None and isinstance(response, dict):
        answers = response.get("answers", {})

    def _answer(name: str) -> Any:
        if isinstance(answers, dict):
            return answers.get(name)
        return getattr(answers, name, None)

    hidden = _answer("hidden_fee")
    bundled = _answer("bundled_product")
    risk = _answer("risk")
    risk_score = _field(risk, "score")
    legend = _field(risk, "legend") or {}
    rounded = str(round(float(risk_score))) if risk_score is not None else None
    return {
        "hidden_fee_probability": _field(hidden, "noul"),
        "bundled_product_probability": _field(bundled, "noul"),
        "risk_score": risk_score,
        "risk_label": legend.get(rounded) if rounded is not None else None,
        "risk_confidence": _field(risk, "confidence"),
        "raw": _to_plain(response),
    }


def _field(obj: Any, name: str) -> Any:
    if obj is None:
        return None
    if isinstance(obj, dict):
        return obj.get(name)
    return getattr(obj, name, None)


def _to_plain(value: Any) -> Any:
    if value is None or isinstance(value, (str, int, float, bool)):
        return value
    if isinstance(value, dict):
        return {k: _to_plain(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [_to_plain(v) for v in value]
    if hasattr(value, "model_dump"):
        return value.model_dump()
    if hasattr(value, "dict"):
        return value.dict()
    if hasattr(value, "__dict__"):
        return {
            key: _to_plain(val)
            for key, val in vars(value).items()
            if not key.startswith("_")
        }
    return str(value)
