"""Shared AWS helpers for SignSafe Lambda handlers."""

from __future__ import annotations

import base64
import json
import logging
import os
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from typing import Any

import boto3
from botocore.exceptions import ClientError

logger = logging.getLogger(__name__)

CORS_HEADERS = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type,Authorization",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
}


def utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def new_document_id() -> str:
    return str(uuid.uuid4())


def json_response(status_code: int, body: dict[str, Any]) -> dict[str, Any]:
    return {
        "statusCode": status_code,
        "headers": CORS_HEADERS,
        "body": json.dumps(body, default=_json_default),
    }


def _json_default(value: Any) -> Any:
    if isinstance(value, Decimal):
        if value % 1 == 0:
            return int(value)
        return float(value)
    raise TypeError(f"Object of type {type(value).__name__} is not JSON serializable")


def parse_api_event(event: dict[str, Any]) -> dict[str, Any]:
    """Normalize API Gateway REST/HTTP payloads into a dict."""
    if event.get("httpMethod") == "OPTIONS" or event.get("requestContext", {}).get(
        "http", {}
    ).get("method") == "OPTIONS":
        return {"_options": True}

    body = event.get("body")
    if body is None:
        payload: dict[str, Any] = {}
    elif event.get("isBase64Encoded"):
        raw = base64.b64decode(body)
        try:
            payload = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            payload = {"file_bytes": raw}
    elif isinstance(body, str):
        payload = json.loads(body) if body.strip() else {}
    elif isinstance(body, dict):
        payload = body
    else:
        payload = {}

    path_params = event.get("pathParameters") or {}
    query = event.get("queryStringParameters") or {}
    payload["_path"] = path_params
    payload["_query"] = query
    payload["_method"] = (
        event.get("httpMethod")
        or event.get("requestContext", {}).get("http", {}).get("method")
        or "POST"
    )
    payload["_raw_event"] = event
    return payload


def documents_bucket() -> str:
    bucket = os.environ.get("DOCUMENTS_BUCKET")
    if not bucket:
        raise RuntimeError("DOCUMENTS_BUCKET is not configured")
    return bucket


def documents_table_name() -> str:
    table = os.environ.get("DOCUMENTS_TABLE")
    if not table:
        raise RuntimeError("DOCUMENTS_TABLE is not configured")
    return table


def s3_client():
    return boto3.client("s3", region_name=os.environ.get("AWS_REGION", "ap-south-1"))


def dynamodb_table():
    resource = boto3.resource(
        "dynamodb", region_name=os.environ.get("AWS_REGION", "ap-south-1")
    )
    return resource.Table(documents_table_name())


def sqs_client():
    return boto3.client("sqs", region_name=os.environ.get("AWS_REGION", "ap-south-1"))


def put_document_record(item: dict[str, Any]) -> None:
    dynamodb_table().put_item(Item=_to_dynamo(item))


def update_document_record(document_id: str, updates: dict[str, Any]) -> None:
    if not updates:
        return
    names = {}
    values = {}
    assignments = []
    for index, (key, value) in enumerate(updates.items()):
        name_key = f"#k{index}"
        value_key = f":v{index}"
        names[name_key] = key
        values[value_key] = _to_dynamo(value)
        assignments.append(f"{name_key} = {value_key}")
    dynamodb_table().update_item(
        Key={"document_id": document_id},
        UpdateExpression="SET " + ", ".join(assignments),
        ExpressionAttributeNames=names,
        ExpressionAttributeValues=values,
    )


def get_document_record(document_id: str) -> dict[str, Any] | None:
    response = dynamodb_table().get_item(Key={"document_id": document_id})
    item = response.get("Item")
    return _from_dynamo(item) if item else None


def upload_bytes(key: str, data: bytes, content_type: str) -> str:
    s3_client().put_object(
        Bucket=documents_bucket(),
        Key=key,
        Body=data,
        ContentType=content_type,
    )
    return key


def download_bytes(key: str) -> bytes:
    response = s3_client().get_object(Bucket=documents_bucket(), Key=key)
    return response["Body"].read()


def enqueue_audio_job(payload: dict[str, Any]) -> None:
    queue_url = os.environ.get("AUDIO_QUEUE_URL")
    if not queue_url:
        logger.warning("AUDIO_QUEUE_URL is not set; skipping audio enqueue")
        return
    sqs_client().send_message(QueueUrl=queue_url, MessageBody=json.dumps(payload))


def decode_file_payload(payload: dict[str, Any]) -> tuple[bytes, str, str]:
    """Return (bytes, filename, content_type) from an API payload or S3 key."""
    filename = payload.get("filename") or "document.pdf"
    content_type = payload.get("content_type") or "application/pdf"

    if payload.get("s3_key"):
        data = download_bytes(payload["s3_key"])
        return data, filename, content_type

    if payload.get("file_base64"):
        return base64.b64decode(payload["file_base64"]), filename, content_type

    if payload.get("file_bytes"):
        return payload["file_bytes"], filename, content_type

    raise ValueError("Provide s3_key, file_base64, or an uploaded file")


def _to_dynamo(value: Any) -> Any:
    if isinstance(value, float):
        return Decimal(str(value))
    if isinstance(value, dict):
        return {k: _to_dynamo(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_to_dynamo(v) for v in value]
    return value


def _from_dynamo(value: Any) -> Any:
    if isinstance(value, Decimal):
        if value % 1 == 0:
            return int(value)
        return float(value)
    if isinstance(value, dict):
        return {k: _from_dynamo(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_from_dynamo(v) for v in value]
    return value


def safe_client_error(exc: Exception) -> str:
    if isinstance(exc, ClientError):
        return exc.response.get("Error", {}).get("Message", str(exc))
    return str(exc)
