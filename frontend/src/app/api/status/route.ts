import { LANGUAGES } from "@/lib/languages";
import { livePasscodeConfigured, liveSarvamAllowed, sarvamKeyConfigured } from "@/lib/passcode";
import { ttsModel } from "@/lib/sarvam";
import type { StatusResponse } from "@/lib/types";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const unlocked = liveSarvamAllowed(request);
  const body: StatusResponse = {
    mode: unlocked ? "live" : "demo",
    live: unlocked,
    live_available: sarvamKeyConfigured() && livePasscodeConfigured(),
    tts_model: ttsModel(),
    languages: LANGUAGES.map((item) => item.code),
  };
  return Response.json(body);
}
