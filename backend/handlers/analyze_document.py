"""Lambda handler: parse a document, analyse clauses, persist the report."""

from __future__ import annotations

import logging
import os
from typing import Any

from aws_utils import (
    decode_file_payload,
    enqueue_audio_job,
    get_document_record,
    json_response,
    new_document_id,
    parse_api_event,
    put_document_record,
    safe_client_error,
    update_document_record,
    upload_bytes,
    utc_now,
)
from sarvam_client import SarvamClient, SarvamClientError

logger = logging.getLogger(__name__)
logger.setLevel(os.environ.get("LOG_LEVEL", "INFO"))


def lambda_handler(event: dict[str, Any], _context: Any) -> dict[str, Any]:
    try:
        payload = parse_api_event(event)
    except Exception as exc:  # noqa: BLE001
        return json_response(400, {"error": f"Invalid request: {exc}"})

    if payload.get("_options"):
        return json_response(200, {"ok": True})

    method = (payload.get("_method") or "POST").upper()
    if method == "GET":
        return _get_document(payload)
    if method == "POST":
        return _analyze_document(payload)
    return json_response(405, {"error": f"Method {method} is not allowed"})


def _get_document(payload: dict[str, Any]) -> dict[str, Any]:
    document_id = (payload.get("_path") or {}).get("document_id") or payload.get(
        "document_id"
    )
    if not document_id:
        return json_response(400, {"error": "document_id is required"})
    record = get_document_record(document_id)
    if not record:
        return json_response(404, {"error": "Document not found"})
    return json_response(200, record)


def _analyze_document(payload: dict[str, Any]) -> dict[str, Any]:
    language = payload.get("language") or payload.get("language_code") or "en-IN"
    document_id = payload.get("document_id") or new_document_id()

    try:
        file_bytes, filename, content_type = decode_file_payload(payload)
    except Exception as exc:  # noqa: BLE001
        return json_response(400, {"error": str(exc)})

    source_key = payload.get("s3_key") or f"uploads/{document_id}/{filename}"
    try:
        if not payload.get("s3_key"):
            upload_bytes(source_key, file_bytes, content_type)

        put_document_record(
            {
                "document_id": document_id,
                "status": "processing",
                "filename": filename,
                "language": language,
                "source_key": source_key,
                "created_at": utc_now(),
                "updated_at": utc_now(),
            }
        )

        client = SarvamClient()
        parsed = client.parse_document(
            file_bytes=file_bytes,
            filename=filename,
            language=language,
            content_type=content_type,
        )
        markdown = parsed.get("markdown") or ""
        analysis = client.analyze_clauses(markdown, language=language)
        analysis["clause_scores"] = _score_clauses(client, analysis)

        warnings = analysis.get("warnings_for_speech") or []
        if analysis.get("summary"):
            warnings = [analysis["summary"], *warnings]

        update_document_record(
            document_id,
            {
                "status": "analyzed",
                "updated_at": utc_now(),
                "parse_job_id": parsed.get("job_id"),
                "parsed_markdown": markdown[:350000],
                "analysis": analysis,
                "audio_status": "queued" if warnings else "skipped",
            },
        )

        if warnings:
            enqueue_audio_job(
                {
                    "document_id": document_id,
                    "language_code": _speech_language(language),
                    "warnings": warnings,
                }
            )

        record = get_document_record(document_id) or {
            "document_id": document_id,
            "status": "analyzed",
            "analysis": analysis,
        }
        return json_response(200, record)
    except SarvamClientError as exc:
        logger.exception("Sarvam analysis failed")
        _mark_failed(document_id, str(exc))
        return json_response(502, {"error": str(exc), "document_id": document_id})
    except Exception as exc:  # noqa: BLE001
        logger.exception("Document analysis failed")
        _mark_failed(document_id, safe_client_error(exc))
        return json_response(500, {"error": safe_client_error(exc), "document_id": document_id})


def _score_clauses(client: SarvamClient, analysis: dict[str, Any]) -> list[dict[str, Any]]:
    scores: list[dict[str, Any]] = []
    clauses = analysis.get("risky_clauses") or []
    for clause in clauses[:8]:
        text = clause.get("text") or clause.get("title") or ""
        if not text:
            continue
        try:
            scored = client.score_clause_risk(text)
            scores.append({"title": clause.get("title"), **scored})
        except Exception as exc:  # noqa: BLE001
            logger.warning("Prism scoring skipped for a clause: %s", exc)
    return scores


def _speech_language(language: str) -> str:
    mapping = {
        "en-IN": "en-IN",
        "hi-IN": "hi-IN",
        "ta-IN": "ta-IN",
        "te-IN": "te-IN",
        "bn-IN": "bn-IN",
        "mr-IN": "mr-IN",
        "kn-IN": "kn-IN",
        "ml-IN": "ml-IN",
        "gu-IN": "gu-IN",
        "pa-IN": "pa-IN",
        "od-IN": "od-IN",
    }
    return mapping.get(language, "hi-IN")


def _mark_failed(document_id: str, error: str) -> None:
    try:
        update_document_record(
            document_id,
            {"status": "failed", "error": error, "updated_at": utc_now()},
        )
    except Exception:  # noqa: BLE001
        logger.exception("Could not persist failure state for %s", document_id)
