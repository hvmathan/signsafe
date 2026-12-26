import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

export const LIVE_DAILY_CAP = 150;
export const DEMO_IP_PER_MINUTE = 20;
export const DEMO_IP_PER_HOUR = 80;
export const LIVE_IP_PER_MINUTE = 6;
export const LIVE_IP_PER_HOUR = 30;
export const UNLOCK_IP_PER_WINDOW = 5;
export const UNLOCK_WINDOW_MS = 15 * 60 * 1000;

type LimitResult = { ok: true } | { ok: false; retryAfter: number };

let db: DatabaseSync | null = null;

function dataDir(): string {
  return process.env.SIGNSAFE_DATA_DIR || path.join(process.cwd(), ".data");
}

function database(): DatabaseSync {
  if (db) return db;
  mkdirSync(dataDir(), { recursive: true });
  db = new DatabaseSync(path.join(dataDir(), "rate-limit.sqlite"));
  db.exec(`
    CREATE TABLE IF NOT EXISTS hits (
      bucket TEXT NOT NULL,
      ts INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS hits_bucket_ts ON hits (bucket, ts);
    CREATE TABLE IF NOT EXISTS daily (
      day TEXT PRIMARY KEY,
      count INTEGER NOT NULL
    );
  `);
  return db;
}

function prune(now: number) {
  database().prepare("DELETE FROM hits WHERE ts < ?").run(now - 24 * 60 * 60 * 1000);
}

function countSince(bucket: string, since: number): number {
  const row = database()
    .prepare("SELECT COUNT(*) AS n FROM hits WHERE bucket = ? AND ts >= ?")
    .get(bucket, since) as { n: number };
  return Number(row?.n || 0);
}

function oldestSince(bucket: string, since: number): number | null {
  const row = database()
    .prepare("SELECT MIN(ts) AS ts FROM hits WHERE bucket = ? AND ts >= ?")
    .get(bucket, since) as { ts: number | null };
  return row?.ts ?? null;
}

function record(bucket: string, now: number) {
  database().prepare("INSERT INTO hits (bucket, ts) VALUES (?, ?)").run(bucket, now);
}

function slidingLimit(bucket: string, limit: number, windowMs: number, now: number): LimitResult {
  const since = now - windowMs;
  const used = countSince(bucket, since);
  if (used >= limit) {
    const oldest = oldestSince(bucket, since) ?? now;
    return { ok: false, retryAfter: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)) };
  }
  record(bucket, now);
  return { ok: true };
}

export function enforceRequestLimits(input: {
  ip: string;
  route: string;
  live: boolean;
}): LimitResult {
  const now = Date.now();
  prune(now);
  const minute = input.live ? LIVE_IP_PER_MINUTE : DEMO_IP_PER_MINUTE;
  const hour = input.live ? LIVE_IP_PER_HOUR : DEMO_IP_PER_HOUR;
  const prefix = `${input.live ? "live" : "demo"}:${input.route}:${input.ip}`;

  const perMinute = slidingLimit(`${prefix}:m`, minute, 60_000, now);
  if (!perMinute.ok) return perMinute;
  const perHour = slidingLimit(`${prefix}:h`, hour, 60 * 60_000, now);
  if (!perHour.ok) return perHour;
  return { ok: true };
}

export function enforceUnlockLimit(ip: string): LimitResult {
  const now = Date.now();
  prune(now);
  return slidingLimit(`unlock:${ip}`, UNLOCK_IP_PER_WINDOW, UNLOCK_WINDOW_MS, now);
}

export function consumeLiveDailyCall(): LimitResult {
  const day = new Date().toISOString().slice(0, 10);
  const store = database();
  store.exec("BEGIN IMMEDIATE");
  try {
    const row = store.prepare("SELECT count FROM daily WHERE day = ?").get(day) as
      | { count: number }
      | undefined;
    const count = Number(row?.count || 0);
    if (count >= LIVE_DAILY_CAP) {
      store.exec("ROLLBACK");
      const tomorrow = Date.parse(`${day}T00:00:00.000Z`) + 24 * 60 * 60 * 1000;
      return { ok: false, retryAfter: Math.max(1, Math.ceil((tomorrow - Date.now()) / 1000)) };
    }
    store
      .prepare(
        "INSERT INTO daily (day, count) VALUES (?, 1) ON CONFLICT(day) DO UPDATE SET count = count + 1",
      )
      .run(day);
    store.exec("COMMIT");
    return { ok: true };
  } catch (error) {
    store.exec("ROLLBACK");
    throw error;
  }
}

export function tooManyRequests(retryAfter: number, message: string) {
  return Response.json(
    { error: message, retry_after: retryAfter },
    { status: 429, headers: { "Retry-After": String(retryAfter) } },
  );
}
