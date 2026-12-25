"""Lambda handler: voice follow-up questions about an analysed document."""

from __future__ import annotations

import base64
import logging
import os
from typing import Any

from aws_utils import (
    get_document_record,
    json_response,
    parse_api_event,
    safe_client_error,
    upload_bytes,
)
from sarvam_client import SarvamClient, chunk_text_for_tts

logger = logging.getLogger(__name__)
logger.setLevel(os.environ.get("LOG_LEVEL", "INFO"))


def lambda_handler(event: dict[str, Any], _context: Any) -> dict[str, Any]:
    try:
        payload = parse_api_event(event)
    except Exception as exc:  # noqa: BLE001
        return json_response(400, {"error": f"Invalid request: {exc}"})

    if payload.get("_options"):
        return json_response(200, {"ok": True})

    document_id = payload.get("document_id")
    if not document_id:
        return json_response(400, {"error": "document_id is required"})

    record = get_document_record(document_id)
    if not record:
        return json_response(404, {"error": "Document not found"})
    if record.get("status") not in {"analyzed", "processing"}:
        return json_response(409, {"error": "Document analysis is not ready"})

    language = payload.get("language") or payload.get("language_code") or record.get(
        "language"
    ) or "en-IN"

    try:
        client = SarvamClient()
        transcript = (payload.get("question") or "").strip()
        detected_language = language

        if not transcript:
            audio_bytes = _read_audio(payload)
            if not audio_bytes:
                return json_response(
                    400, {"error": "Provide question text or audio_base64"}
                )
            stt = client.transcribe_audio(
                audio_bytes,
                filename=payload.get("filename") or "question.wav",
                language_code=language if language != "en-IN" else None,
                content_type=payload.get("content_type") or "audio/wav",
            )
            transcript = (stt.get("transcript") or "").strip()
            detected_language = stt.get("language_code") or language

        if not transcript:
            return json_response(422, {"error": "Could not transcribe the question"})

        analysis = record.get("analysis") or {}
        answer = client.answer_question(
            question=transcript,
            analysis=analysis,
            document_excerpt=record.get("parsed_markdown") or "",
            language=language,
        )

        spoken_answer = answer
        if language not in {"en-IN", "en"}:
            spoken_answer = client.translate_text(
                answer, target_language_code=language, source_language_code="auto"
            )

        audio_clips = []
        if payload.get("speak_answer", True):
            for index, chunk in enumerate(chunk_text_for_tts(spoken_answer)):
                audio = client.synthesize_speech(chunk, language_code=_tts_language(language))
                key = f"audio/{document_id}/qa-{index:02d}.wav"
                upload_bytes(key, audio, "audio/wav")
                audio_clips.append(
                    {
                        "index": index,
                        "key": key,
                        "audio_base64": base64.b64encode(audio).decode("ascii"),
                    }
                )

        return json_response(
            200,
            {
                "document_id": document_id,
                "transcript": transcript,
                "language_code": detected_language,
                "answer": answer,
                "spoken_answer": spoken_answer,
                "audio_clips": [
                    {"index": clip["index"], "key": clip["key"]} for clip in audio_clips
                ],
                "audio_base64": audio_clips[0]["audio_base64"] if audio_clips else None,
            },
        )
    except Exception as exc:  # noqa: BLE001
        logger.exception("Voice Q&A failed")
        return json_response(502, {"error": safe_client_error(exc)})


def _read_audio(payload: dict[str, Any]) -> bytes | None:
    if payload.get("audio_base64"):
        return base64.b64decode(payload["audio_base64"])
    return None


def _tts_language(language: str) -> str:
    supported = {
        "en-IN",
        "hi-IN",
        "bn-IN",
        "gu-IN",
        "kn-IN",
        "ml-IN",
        "mr-IN",
        "od-IN",
        "pa-IN",
        "ta-IN",
        "te-IN",
    }
    return language if language in supported else "hi-IN"
