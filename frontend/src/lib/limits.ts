export const MAX_FILE_BYTES = 8 * 1024 * 1024;
export const MAX_TEXT_CHARS = 20_000;
export const MAX_QUESTION_CHARS = 1_000;
export const MAX_AUDIO_BYTES = 180 * 1024;
export const MAX_DICTATE_BYTES = 2 * 1024 * 1024;
export const MAX_CLONE_BYTES = 4 * 1024 * 1024;
export const MAX_TTS_CHARS = 2_000;
export const MAX_EXCERPT_CHARS = 4_000;
export const MAX_FILENAME_CHARS = 180;
export const MAX_PROMISE_CHARS = 2_000;

export const ANALYZE_MAX_BODY_BYTES = 12 * 1024 * 1024;
export const AUDIO_MAX_BODY_BYTES = 64 * 1024;
export const QA_MAX_BODY_BYTES = 256 * 1024;
export const UNLOCK_MAX_BODY_BYTES = 2 * 1024;
export const DICTATE_MAX_BODY_BYTES = 4 * 1024 * 1024;
export const STUDIO_MAX_BODY_BYTES = 6 * 1024 * 1024;
export const REVIEWER_MAX_BODY_BYTES = 256 * 1024;
export const VOICE_SESSION_MAX_BODY_BYTES = 4 * 1024;

export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "anon";
  return request.headers.get("x-real-ip") || "anon";
}

export function jsonError(message: string, status: number, extra?: Record<string, unknown>) {
  return Response.json({ error: message, ...extra }, { status });
}
