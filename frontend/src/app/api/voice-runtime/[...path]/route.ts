import { clientKey, jsonError } from "@/lib/limits";
import { liveSarvamAllowed } from "@/lib/passcode";
import { enforceRequestLimits, tooManyRequests } from "@/lib/rate-limit";
import { voiceAgentsConfigured } from "@/lib/sarvam-suite";

export const runtime = "nodejs";

async function proxy(request: Request, path: string[]) {
  if (!voiceAgentsConfigured()) {
    return jsonError("Talk to SignSafe is not configured on this server.", 404);
  }
  if (!liveSarvamAllowed(request)) {
    return jsonError("Live Voice Agents need a configured Sarvam key, and an unlock only if the optional passcode lock is on.", 403);
  }
  const limited = await enforceRequestLimits({
    ip: clientKey(request),
    route: "voice-runtime",
    live: true,
  });
  if (!limited.ok) {
    return tooManyRequests(limited.retryAfter, "Too many Voice Agents requests. Please wait a moment.");
  }

  const key = process.env.SARVAM_VOICE_WORKSPACE_KEY;
  if (!key) return jsonError("Talk to SignSafe is not configured on this server.", 404);

  const target = new URL(
    `https://apps.sarvam.ai/api/app-runtime/${path.map(encodeURIComponent).join("/")}`,
  );
  const incoming = new URL(request.url);
  incoming.searchParams.forEach((value, name) => target.searchParams.set(name, value));

  const headers = new Headers();
  headers.set("X-API-Key", key);
  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("Content-Type", contentType);

  const upstream = await fetch(target, {
    method: request.method,
    headers,
    body: request.method === "GET" || request.method === "HEAD" ? undefined : await request.arrayBuffer(),
  });
  const body = await upstream.arrayBuffer();
  return new Response(body, {
    status: upstream.status,
    headers: {
      "Content-Type": upstream.headers.get("content-type") || "application/json",
    },
  });
}

export async function GET(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return proxy(request, path);
}

export async function POST(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return proxy(request, path);
}
