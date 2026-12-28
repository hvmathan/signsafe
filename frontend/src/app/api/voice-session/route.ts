import { PayloadTooLargeError, readLimitedJson } from "@/lib/body";
import { clientKey, jsonError, VOICE_SESSION_MAX_BODY_BYTES } from "@/lib/limits";
import { liveSarvamAllowed, wantsDemoMode } from "@/lib/passcode";
import { enforceRequestLimits, tooManyRequests } from "@/lib/rate-limit";
import { fetchVoiceAgentSignedUrl, voiceAgentsConfigured } from "@/lib/sarvam-suite";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!voiceAgentsConfigured()) {
    return jsonError("Talk to SignSafe is not configured on this server.", 404);
  }

  let payload: Record<string, unknown>;
  try {
    payload = await readLimitedJson(request, VOICE_SESSION_MAX_BODY_BYTES);
  } catch (error) {
    if (error instanceof PayloadTooLargeError) {
      return jsonError("Payload too large", 413);
    }
    return jsonError("Send JSON to start a voice walkthrough.", 400);
  }

  const live = liveSarvamAllowed(request) && !wantsDemoMode(payload);
  const limited = await enforceRequestLimits({
    ip: clientKey(request),
    route: "voice-session",
    live,
  });
  if (!limited.ok) {
    return tooManyRequests(limited.retryAfter, "Too many voice-session requests. Please wait a moment.");
  }

  if (!live) {
    return Response.json({
      mode: "demo",
      ready: true,
      note: "Interactive Demo Mode can preview Talk to SignSafe. Turn off Demo Mode to start a real Voice Agents session.",
    });
  }

  try {
    const signed = await fetchVoiceAgentSignedUrl();
    return Response.json({
      mode: "live",
      ready: true,
      signed_url: signed.url,
      org_id: process.env.SARVAM_VOICE_ORG_ID,
      workspace_id: process.env.SARVAM_VOICE_WORKSPACE_ID,
      app_id: process.env.SARVAM_VOICE_APP_ID,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not start Voice Agents";
    return jsonError(message, 502);
  }
}
