export function isMicDenied(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const name = "name" in error ? String(error.name) : "";
  const message = "message" in error ? String(error.message) : "";
  return (
    name === "NotAllowedError" ||
    name === "PermissionDeniedError" ||
    name === "NotFoundError" ||
    /permission denied|not allowed|microphone/i.test(message)
  );
}

export const DEFAULT_LANGUAGE = "en-IN" as const;
