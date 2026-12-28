import { clientKey } from "@/lib/limits";
import { enforceStatusLimit, tooManyRequests } from "@/lib/rate-limit";

const BACKEND_URL = "https://9jar5g3v43.execute-api.ap-south-1.amazonaws.com/Prod";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const limited = await enforceStatusLimit(clientKey(request));
  if (!limited.ok) {
    return tooManyRequests(limited.retryAfter, "Too many backend status checks. Please wait a moment.");
  }
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    const response = await fetch(BACKEND_URL, {
      method: "GET",
      signal: controller.signal,
      cache: "no-store",
    });
    return Response.json({
      region: "ap-south-1",
      name: "signsafe-backend",
      url: BACKEND_URL,
      reachable: response.ok || response.status < 500,
      status: response.status,
      latency_ms: Date.now() - started,
      pipeline: ["API Gateway", "Analyze Lambda", "Audio Lambda", "Voice Q&A Lambda", "S3", "DynamoDB", "SQS"],
    });
  } catch {
    return Response.json({
      region: "ap-south-1",
      name: "signsafe-backend",
      url: BACKEND_URL,
      reachable: false,
      status: null,
      latency_ms: Date.now() - started,
      pipeline: ["API Gateway", "Analyze Lambda", "Audio Lambda", "Voice Q&A Lambda", "S3", "DynamoDB", "SQS"],
      note: "The Mumbai API did not answer this read-only check. The web demo still runs locally.",
    });
  } finally {
    clearTimeout(timer);
  }
}
