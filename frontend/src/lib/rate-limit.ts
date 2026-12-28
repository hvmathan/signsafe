import { sql } from "./db";

export const LIVE_DAILY_CAP = 150;
export const DEMO_IP_PER_MINUTE = 20;
export const DEMO_IP_PER_HOUR = 80;
export const LIVE_IP_PER_MINUTE = 6;
export const LIVE_IP_PER_HOUR = 20;
export const LIVE_SCAN_IP_PER_MINUTE = 2;
export const LIVE_SCAN_IP_PER_HOUR = 5;
export const UNLOCK_IP_PER_WINDOW = 5;
export const UNLOCK_WINDOW_MS = 15 * 60 * 1000;

type LimitResult = { ok: true } | { ok: false; retryAfter: number };

async function prune(now: number) {
  await sql("DELETE FROM rate_hits WHERE ts < $1", [now - 24 * 60 * 60 * 1000]);
}

async function countSince(bucket: string, since: number): Promise<number> {
  const rows = await sql<{ n: string | number }>(
    "SELECT COUNT(*) AS n FROM rate_hits WHERE bucket = $1 AND ts >= $2",
    [bucket, since],
  );
  return Number(rows[0]?.n || 0);
}

async function oldestSince(bucket: string, since: number): Promise<number | null> {
  const rows = await sql<{ ts: string | number | null }>(
    "SELECT MIN(ts) AS ts FROM rate_hits WHERE bucket = $1 AND ts >= $2",
    [bucket, since],
  );
  return rows[0]?.ts == null ? null : Number(rows[0].ts);
}

async function record(bucket: string, now: number) {
  await sql("INSERT INTO rate_hits (bucket, ts) VALUES ($1, $2)", [bucket, now]);
}

async function slidingLimit(
  bucket: string,
  limit: number,
  windowMs: number,
  now: number,
): Promise<LimitResult> {
  const since = now - windowMs;
  const used = await countSince(bucket, since);
  if (used >= limit) {
    const oldest = (await oldestSince(bucket, since)) ?? now;
    return { ok: false, retryAfter: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)) };
  }
  await record(bucket, now);
  return { ok: true };
}

export async function enforceRequestLimits(input: {
  ip: string;
  route: string;
  live: boolean;
}): Promise<LimitResult> {
  const now = Date.now();
  await prune(now);
  const scan = input.live && input.route === "analyze";
  const minute = input.live ? (scan ? LIVE_SCAN_IP_PER_MINUTE : LIVE_IP_PER_MINUTE) : DEMO_IP_PER_MINUTE;
  const hour = input.live ? (scan ? LIVE_SCAN_IP_PER_HOUR : LIVE_IP_PER_HOUR) : DEMO_IP_PER_HOUR;
  const prefix = `${input.live ? "live" : "demo"}:${input.route}:${input.ip}`;

  const perMinute = await slidingLimit(`${prefix}:m`, minute, 60_000, now);
  if (!perMinute.ok) return perMinute;
  return slidingLimit(`${prefix}:h`, hour, 60 * 60_000, now);
}

export async function enforceStatusLimit(ip: string): Promise<LimitResult> {
  const now = Date.now();
  await prune(now);
  return slidingLimit(`status:${ip}`, 30, 60_000, now);
}

export async function enforceUnlockLimit(ip: string): Promise<LimitResult> {
  const now = Date.now();
  await prune(now);
  return slidingLimit(`unlock:${ip}`, UNLOCK_IP_PER_WINDOW, UNLOCK_WINDOW_MS, now);
}

export async function consumeLiveDailyCall(): Promise<LimitResult> {
  const day = new Date().toISOString().slice(0, 10);
  const rows = await sql<{ count: number }>(
    `INSERT INTO live_daily (day, count) VALUES ($1, 1)
     ON CONFLICT (day) DO UPDATE SET count = live_daily.count + 1
     WHERE live_daily.count < $2
     RETURNING count`,
    [day, LIVE_DAILY_CAP],
  );
  if (!rows.length) {
    const tomorrow = Date.parse(`${day}T00:00:00.000Z`) + 24 * 60 * 60 * 1000;
    return { ok: false, retryAfter: Math.max(1, Math.ceil((tomorrow - Date.now()) / 1000)) };
  }
  return { ok: true };
}

export function tooManyRequests(retryAfter: number, message: string) {
  return Response.json(
    { error: message, retry_after: retryAfter },
    { status: 429, headers: { "Retry-After": String(retryAfter) } },
  );
}
