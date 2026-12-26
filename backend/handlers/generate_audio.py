"""SQS worker: chunk urgent warnings, synthesize speech, store clips in S3."""

from __future__ import annotations

import json
import logging
import os
from typing import Any

from aws_utils import update_document_record, upload_bytes, utc_now
from sarvam_client import SarvamClient, chunk_text_for_tts, speech_language

logger = logging.getLogger(__name__)
logger.setLevel(os.environ.get("LOG_LEVEL", "INFO"))


def lambda_handler(event: dict[str, Any], _context: Any) -> dict[str, Any]:
    records = event.get("Records") or []
    results = []
    for record in records:
        results.append(_process_record(record))
    return {"ok": True, "results": results}


def _process_record(record: dict[str, Any]) -> dict[str, Any]:
    body = record.get("body") or "{}"
    payload = json.loads(body) if isinstance(body, str) else body
    document_id = payload.get("document_id")
    if not document_id:
        logger.error("Audio job missing document_id")
        return {"status": "ignored", "reason": "missing document_id"}

    language_code = speech_language(payload.get("language_code") or "hi-IN")
    warnings = payload.get("warnings") or []
    spoken = " ".join(str(item).strip() for item in warnings if str(item).strip())
    chunks = chunk_text_for_tts(spoken)

    try:
        client = SarvamClient()
        clips = []
        for index, chunk in enumerate(chunks):
            audio = client.synthesize_speech(chunk, language_code=language_code)
            key = f"audio/{document_id}/warning-{index:02d}.wav"
            upload_bytes(key, audio, "audio/wav")
            clips.append({"index": index, "key": key, "text": chunk})

        update_document_record(
            document_id,
            {
                "audio_status": "ready",
                "audio_clips": clips,
                "updated_at": utc_now(),
            },
        )
        return {"document_id": document_id, "status": "ready", "clips": len(clips)}
    except Exception as exc:  # noqa: BLE001
        logger.exception("Audio generation failed for %s", document_id)
        try:
            update_document_record(
                document_id,
                {
                    "audio_status": "failed",
                    "audio_error": str(exc),
                    "updated_at": utc_now(),
                },
            )
        except Exception:  # noqa: BLE001
            logger.exception("Could not persist audio failure for %s", document_id)
        raise
