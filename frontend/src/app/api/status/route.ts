import { LANGUAGES } from "@/lib/languages";
import { clientKey } from "@/lib/limits";
import { livePasscodeConfigured, liveSessionAllowed, sarvamKeyConfigured } from "@/lib/passcode";
import { enforceStatusLimit, tooManyRequests } from "@/lib/rate-limit";
import { ttsModel } from "@/lib/sarvam";
import { voiceAgentsConfigured } from "@/lib/sarvam-suite";
import type { StatusResponse } from "@/lib/types";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const limited = await enforceStatusLimit(clientKey(request));
  if (!limited.ok) {
    return tooManyRequests(limited.retryAfter, "Too many status requests. Please wait a moment.");
  }

  const unlocked = liveSessionAllowed(request);
  const body: StatusResponse = {
    mode: unlocked ? "live" : "demo",
    live: unlocked,
    live_available: sarvamKeyConfigured() && livePasscodeConfigured(),
    passcode_required: true,
    tts_model: ttsModel(),
    languages: LANGUAGES.map((item) => item.code),
    voice_agents_ready: voiceAgentsConfigured(),
  };
  return Response.json(body);
}
