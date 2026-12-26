import { LANGUAGES } from "@/lib/languages";
import { isLiveMode, ttsModel } from "@/lib/sarvam";
import type { StatusResponse } from "@/lib/types";

export const runtime = "nodejs";

export async function GET() {
  const live = isLiveMode();
  const body: StatusResponse = {
    mode: live ? "live" : "demo",
    live,
    tts_model: ttsModel(),
    languages: LANGUAGES.map((item) => item.code),
  };
  return Response.json(body);
}
