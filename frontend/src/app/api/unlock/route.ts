import { PayloadTooLargeError, readLimitedJson } from "@/lib/body";
import { clientKey, jsonError, UNLOCK_MAX_BODY_BYTES } from "@/lib/limits";
import {
  createLiveSessionCookie,
  livePasscodeConfigured,
  passcodesMatch,
  sarvamKeyConfigured,
} from "@/lib/passcode";
import { enforceUnlockLimit, tooManyRequests } from "@/lib/rate-limit";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const limited = await enforceUnlockLimit(clientKey(request));
  if (!limited.ok) {
    return tooManyRequests(limited.retryAfter, "Too many unlock attempts. Please wait.");
  }

  if (!sarvamKeyConfigured() || !livePasscodeConfigured()) {
    return jsonError("Live Sarvam Mode is not configured on this server.", 403);
  }

  let payload: Record<string, unknown>;
  try {
    payload = await readLimitedJson(request, UNLOCK_MAX_BODY_BYTES);
  } catch (error) {
    if (error instanceof PayloadTooLargeError) {
      return jsonError("Payload too large", 413);
    }
    return jsonError("Send JSON with a passcode.", 400);
  }

  const passcode = typeof payload.passcode === "string" ? payload.passcode : "";
  if (!passcode || passcode.length > 200) {
    return jsonError("Enter the live access passcode.", 400);
  }
  if (!passcodesMatch(passcode, process.env.SIGNSAFE_LIVE_PASSCODE || "")) {
    return jsonError("That passcode is not valid.", 401);
  }

  const cookie = createLiveSessionCookie();
  if (!cookie) return jsonError("Live Sarvam Mode is not configured on this server.", 403);
  return Response.json(
    { ok: true, live: true },
    { headers: { "Set-Cookie": cookie } },
  );
}
