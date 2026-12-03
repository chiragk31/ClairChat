export const SESSION_COOKIE_NAME = "clairz_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 5; // 5 hours

export function getConfiguredPassword(): string | undefined {
  const pw = process.env.APP_PASSWORD;
  return pw && pw.length > 0 ? pw : undefined;
}

function getSigningSecret(): string | undefined {
  const secret = process.env.AUTH_SECRET || process.env.APP_PASSWORD;
  return secret && secret.length > 0 ? secret : undefined;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function fromHex(hex: string): Uint8Array | null {
  if (hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) return null;
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function hmacSha256(message: string, secret: string): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return new Uint8Array(sig);
}

export async function verifyPassword(input: string): Promise<boolean> {
  const expected = getConfiguredPassword();
  if (!expected) return false;

  const enc = new TextEncoder();
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(input)),
    crypto.subtle.digest("SHA-256", enc.encode(expected)),
  ]);
  return constantTimeEqual(new Uint8Array(hashA), new Uint8Array(hashB));
}

export async function createSessionToken(): Promise<string | null> {
  const secret = getSigningSecret();
  if (!secret) return null;

  const issuedAt = String(Date.now());
  const sig = await hmacSha256(`clairz-session:${issuedAt}`, secret);
  return `${issuedAt}.${toHex(sig)}`;
}

export async function verifySessionToken(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const secret = getSigningSecret();
  if (!secret) return false;

  const parts = token.split(".");
  if (parts.length !== 2) return false;

  const [issuedAtStr, sigHex] = parts;
  if (!/^\d+$/.test(issuedAtStr)) return false;

  const issuedAt = Number(issuedAtStr);
  const now = Date.now();
  if (issuedAt > now + 60_000) return false;
  if (now - issuedAt > SESSION_MAX_AGE_SECONDS * 1000) return false;

  const providedSig = fromHex(sigHex);
  if (!providedSig) return false;

  const expectedSig = await hmacSha256(`clairz-session:${issuedAtStr}`, secret);
  return constantTimeEqual(providedSig, expectedSig);
}
