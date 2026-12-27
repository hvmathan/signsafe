import { createHmac, timingSafeEqual } from "node:crypto";

const COOKIE_NAME = "signsafe_live";
const SESSION_MS = 12 * 60 * 60 * 1000;

export function livePasscodeConfigured(): boolean {
  return Boolean(process.env.SIGNSAFE_LIVE_PASSCODE);
}

export function sarvamKeyConfigured(): boolean {
  return Boolean(process.env.SARVAM_API_KEY);
}

function digest(value: string): Buffer {
  return createHmac("sha256", "signsafe-passcode-compare").update(value).digest();
}

export function passcodesMatch(provided: string, expected: string): boolean {
  const left = digest(provided);
  const right = digest(expected);
  return timingSafeEqual(left, right);
}

export function readCookie(request: Request, name: string): string | null {
  const header = request.headers.get("cookie");
  if (!header) return null;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

function sessionSecret(): string | null {
  return process.env.SIGNSAFE_LIVE_PASSCODE || null;
}

export function createLiveSessionCookie(): string | null {
  const secret = sessionSecret();
  if (!secret) return null;
  const expires = Date.now() + SESSION_MS;
  const payload = String(expires);
  const signature = createHmac("sha256", secret).update(payload).digest("hex");
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE_NAME}=${payload}.${signature}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(SESSION_MS / 1000)}${secure}`;
}

export function clearLiveSessionCookie(): string {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure}`;
}

export function cookieSessionValid(request: Request): boolean {
  const secret = sessionSecret();
  const raw = readCookie(request, COOKIE_NAME);
  if (!secret || !raw) return false;
  const [expires, signature] = raw.split(".");
  if (!expires || !signature) return false;
  if (!/^\d+$/.test(expires) || Number(expires) < Date.now()) return false;
  const expected = createHmac("sha256", secret).update(expires).digest("hex");
  const left = Buffer.from(signature);
  const right = Buffer.from(expected);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function requestHasLivePasscode(request: Request): boolean {
  const expected = process.env.SIGNSAFE_LIVE_PASSCODE;
  if (!expected) return false;
  const header = request.headers.get("x-signsafe-passcode");
  if (header && passcodesMatch(header, expected)) return true;
  return cookieSessionValid(request);
}

/** Status checks use the HttpOnly session cookie only, never a guessed header. */
export function liveSessionAllowed(request: Request): boolean {
  return sarvamKeyConfigured() && livePasscodeConfigured() && cookieSessionValid(request);
}

/** Live Sarvam calls run only when the key, passcode, and a matching unlock are all present. */
export function liveSarvamAllowed(request: Request): boolean {
  return sarvamKeyConfigured() && livePasscodeConfigured() && requestHasLivePasscode(request);
}
