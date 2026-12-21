// Passcode lock. Works in the Edge runtime (middleware) and in route handlers.
export const SESSION_COOKIE = "hobson_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 90; // 90 days: it's one phone

async function hmacHex(key: string, message: string) {
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, enc.encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function timingSafeEqual(a: string, b: string) {
  let diff = a.length ^ b.length;
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

export function passcodeConfigured() {
  return Boolean(process.env.APP_PASSCODE?.trim());
}

/** The value stored in the cookie after a correct passcode. Changing the passcode logs everyone out. */
export async function expectedSessionToken() {
  const pass = process.env.APP_PASSCODE!.trim();
  const secret = process.env.SESSION_SECRET?.trim() || pass;
  return hmacHex(secret, `hobson-session-v1:${pass}`);
}

export async function isValidSession(cookieValue: string | undefined) {
  // Open mode: no passcode means every request is treated as unlocked.
  if (!passcodeConfigured()) return true;
  if (!cookieValue) return false;
  return timingSafeEqual(cookieValue, await expectedSessionToken());
}

/** Shared-secret check for machine callers (listing sites, GoHighLevel webhooks). */
export function hasValidEventsSecret(request: Request) {
  const secret = process.env.EVENTS_SECRET?.trim();
  if (!secret) return false;
  const header = request.headers.get("x-hobson-secret") ?? request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  return timingSafeEqual(header, secret);
}
