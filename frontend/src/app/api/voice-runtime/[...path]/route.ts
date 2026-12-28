import { clientKey, jsonError } from "@/lib/limits";
import { liveSarvamAllowed, voiceSessionValid } from "@/lib/passcode";
import { consumeLiveDailyCall, enforceRequestLimits, tooManyRequests } from "@/lib/rate-limit";
import { voiceAgentsConfigured } from "@/lib/sarvam-suite";

export const runtime = "nodejs";

const MAX_UPSTREAM_BYTES = 16 * 1024;
const ALLOWED_QUERY = new Set([
  "interaction_type",
  "version",
  "user_identifier",
  "user_identifier_type",
]);

function configuredVoicePath(path: string[]): boolean {
  const org = process.env.SARVAM_VOICE_ORG_ID;
  const workspace = process.env.SARVAM_VOICE_WORKSPACE_ID;
  const appId = process.env.SARVAM_VOICE_APP_ID;
  if (!org || !workspace || !appId || path.length !== 7) return false;
  return (
    path[0] === "orgs" &&
    path[1] === org &&
    path[2] === "workspaces" &&
    path[3] === workspace &&
    path[4] === "apps" &&
    path[5] === appId &&
    path[6] === "url"
  );
}

function allowedQuery(search: URLSearchParams): URLSearchParams | null {
  const next = new URLSearchParams();
  for (const [name, value] of search.entries()) {
    if (!ALLOWED_QUERY.has(name)) return null;
    if (name === "interaction_type" && value !== "call" && value !== "chat") return null;
    if (name === "version" && !/^\d{1,4}$/.test(value)) return null;
    if (name === "user_identifier" && !/^[A-Za-z0-9._:-]{1,80}$/.test(value)) return null;
    if (name === "user_identifier_type" && value !== "custom") return null;
    next.set(name, value);
  }
  return next;
}

async function proxy(request: Request, path: string[]) {
  if (request.method !== "GET") {
    return jsonError("Voice runtime only accepts the signed-URL lookup.", 405);
  }
  if (!voiceAgentsConfigured()) {
    return jsonError("Talk to SignSafe is not configured on this server.", 404);
  }
  if (!liveSarvamAllowed(request) || !voiceSessionValid(request)) {
    return jsonError("Start a live Talk to SignSafe session before requesting a voice connection.", 403);
  }
  if (!configuredVoicePath(path)) {
    return jsonError("That voice runtime path is not allowed.", 404);
  }

  const incoming = new URL(request.url);
  const query = allowedQuery(incoming.searchParams);
  if (!query) return jsonError("That voice runtime query is not allowed.", 400);

  const limited = await enforceRequestLimits({
    ip: clientKey(request),
    route: "voice-runtime",
    live: true,
  });
  if (!limited.ok) {
    return tooManyRequests(limited.retryAfter, "Too many Voice Agents requests. Please wait a moment.");
  }

  const budget = await consumeLiveDailyCall();
  if (!budget.ok) {
    return tooManyRequests(budget.retryAfter, "Daily live Sarvam cap reached.");
  }

  const key = process.env.SARVAM_VOICE_WORKSPACE_KEY;
  const org = process.env.SARVAM_VOICE_ORG_ID;
  const workspace = process.env.SARVAM_VOICE_WORKSPACE_ID;
  const appId = process.env.SARVAM_VOICE_APP_ID;
  if (!key || !org || !workspace || !appId) {
    return jsonError("Talk to SignSafe is not configured on this server.", 404);
  }

  const target = new URL(
    `https://apps.sarvam.ai/api/app-runtime/orgs/${encodeURIComponent(org)}/workspaces/${encodeURIComponent(workspace)}/apps/${encodeURIComponent(appId)}/url`,
  );
  query.forEach((value, name) => target.searchParams.set(name, value));

  const upstream = await fetch(target, {
    method: "GET",
    headers: { "X-API-Key": key },
  });
  const body = await upstream.arrayBuffer();
  if (body.byteLength > MAX_UPSTREAM_BYTES) {
    return jsonError("Voice runtime response was too large.", 502);
  }
  return new Response(body, {
    status: upstream.status,
    headers: {
      "Content-Type": "application/json",
    },
  });
}

export async function GET(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return proxy(request, path);
}

export async function POST() {
  return jsonError("Voice runtime only accepts the signed-URL lookup.", 405);
}
