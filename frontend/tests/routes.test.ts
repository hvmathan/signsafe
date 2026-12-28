import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

test("status route does not accept a passcode header", () => {
  const source = readFileSync(join(root, "src/app/api/status/route.ts"), "utf8");
  assert.doesNotMatch(source, /x-signsafe-passcode/);
  assert.match(source, /liveSessionAllowed/);
  assert.match(source, /enforceStatusLimit/);
});

test("analyze route keeps demo pipeline and body limits", () => {
  const source = readFileSync(join(root, "src/app/api/analyze/route.ts"), "utf8");
  assert.match(source, /ANALYZE_MAX_BODY_BYTES/);
  assert.match(source, /liveSarvamAllowed/);
  assert.match(source, /document_text/);
  assert.match(source, /buildPipeline/);
});

test("live mode stays passcode gated", () => {
  const unlock = readFileSync(join(root, "src/app/api/unlock/route.ts"), "utf8");
  const passcode = readFileSync(join(root, "src/lib/passcode.ts"), "utf8");
  assert.match(unlock, /enforceUnlockLimit/);
  assert.match(passcode, /SIGNSAFE_LIVE_PASSCODE/);
  assert.match(passcode, /timingSafeEqual/);
  assert.match(passcode, /livePasscodeConfigured\(\) && requestHasLivePasscode/);
  assert.doesNotMatch(passcode, /x-signsafe-passcode/);
  assert.doesNotMatch(passcode, /SIGNSAFE_REQUIRE_LIVE_PASSCODE/);
});

test("daily live cap remains 150 and live scans are limited to 5 per hour", () => {
  const limits = readFileSync(join(root, "src/lib/rate-limit.ts"), "utf8");
  assert.match(limits, /LIVE_DAILY_CAP = 150/);
  assert.match(limits, /LIVE_SCAN_IP_PER_HOUR = 5/);
});

test("voice agents stay inspectable in demo when env vars are unset", () => {
  const page = readFileSync(join(root, "src/app/page.tsx"), "utf8");
  const panel = readFileSync(join(root, "src/components/SuitePanels.tsx"), "utf8");
  assert.match(page, /TalkToSignSafePanel/);
  assert.doesNotMatch(page, /status\?\.voice_agents_ready && <TalkToSignSafePanel/);
  assert.match(panel, /Demo Walkthrough/);
});

test("voice runtime only proxies the configured signed-URL lookup", () => {
  const source = readFileSync(join(root, "src/app/api/voice-runtime/[...path]/route.ts"), "utf8");
  assert.match(source, /configuredVoicePath/);
  assert.match(source, /voiceSessionValid/);
  assert.match(source, /allowedQuery/);
  assert.match(source, /path\[6\] === "url"/);
  assert.doesNotMatch(source, /path\.map\(encodeURIComponent\)/);
  assert.doesNotMatch(source, /incoming\.searchParams\.forEach/);
});

test("backend health check uses a fixed Mumbai URL", () => {
  const source = readFileSync(join(root, "src/app/api/backend-health/route.ts"), "utf8");
  assert.match(source, /9jar5g3v43\.execute-api\.ap-south-1\.amazonaws\.com\/Prod/);
  assert.doesNotMatch(source, /searchParams/);
});
