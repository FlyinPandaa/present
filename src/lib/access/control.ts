const encoder = new TextEncoder();
const decoder = new TextDecoder();

export const ACCESS_COOKIE_NAME = "present_access";
export const ACCESS_CODE_WINDOW_MS = 6 * 60 * 60 * 1_000;
export const ACCESS_CODE_OVERLAP_MS = 15 * 60 * 1_000;
export const ACCESS_SESSION_MS = 8 * 60 * 60 * 1_000;
export const ACCESS_CODE_LENGTH = 12;

type AccessCookiePayload = {
  version: 1;
  issuedAt: number;
  expiresAt: number;
};

export type AccessConfig = {
  codeSecret: string;
  sessionSecret: string;
};

export function getAccessConfig(): AccessConfig | null {
  const codeSecret = process.env.PRESENT_ACCESS_CODE_SECRET;
  const sessionSecret = process.env.PRESENT_ACCESS_SESSION_SECRET;
  if (!codeSecret || !sessionSecret) return null;
  return { codeSecret, sessionSecret };
}

export async function createAccessCode(
  codeSecret: string,
  now = Date.now(),
): Promise<string> {
  const window = Math.floor(now / ACCESS_CODE_WINDOW_MS);
  const digest = await hmac(codeSecret, `present-access-code:v1:${window}`);
  return toBase32(digest).slice(0, ACCESS_CODE_LENGTH);
}

export async function verifyAccessCode(
  submittedCode: string,
  codeSecret: string,
  now = Date.now(),
): Promise<boolean> {
  const normalized = submittedCode.trim().toUpperCase();
  if (!new RegExp(`^[A-Z2-7]{${ACCESS_CODE_LENGTH}}$`).test(normalized)) {
    return false;
  }
  const expected = await createAccessCode(codeSecret, now);
  if (constantTimeEqual(encoder.encode(normalized), encoder.encode(expected))) {
    return true;
  }
  if (now % ACCESS_CODE_WINDOW_MS >= ACCESS_CODE_OVERLAP_MS) return false;
  const previous = await createAccessCode(codeSecret, now - ACCESS_CODE_WINDOW_MS);
  return constantTimeEqual(encoder.encode(normalized), encoder.encode(previous));
}

export async function createAccessSession(
  sessionSecret: string,
  now = Date.now(),
): Promise<string> {
  const payload: AccessCookiePayload = {
    version: 1,
    issuedAt: now,
    expiresAt: now + ACCESS_SESSION_MS,
  };
  const encodedPayload = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const signature = toBase64Url(await hmac(sessionSecret, encodedPayload));
  return `${encodedPayload}.${signature}`;
}

export async function verifyAccessSession(
  token: string | undefined,
  sessionSecret: string,
  now = Date.now(),
): Promise<boolean> {
  if (!token) return false;
  const [encodedPayload, signature, extra] = token.split(".");
  if (!encodedPayload || !signature || extra) return false;

  const expectedSignature = toBase64Url(await hmac(sessionSecret, encodedPayload));
  if (
    !constantTimeEqual(
      encoder.encode(signature),
      encoder.encode(expectedSignature),
    )
  ) {
    return false;
  }

  try {
    const bytes = fromBase64Url(encodedPayload);
    if (!bytes) return false;
    const payload = JSON.parse(decoder.decode(bytes)) as AccessCookiePayload;
    return (
      payload.version === 1 &&
      Number.isFinite(payload.issuedAt) &&
      Number.isFinite(payload.expiresAt) &&
      payload.expiresAt > now &&
      payload.expiresAt <= payload.issuedAt + ACCESS_SESSION_MS
    );
  } catch {
    return false;
  }
}

export function safeInternalPath(value: unknown): "/" | "/camcheck" {
  return value === "/camcheck" ? "/camcheck" : "/";
}

export function accessCookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: ACCESS_SESSION_MS / 1_000,
  };
}

async function hmac(secret: string, message: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return new Uint8Array(
    await crypto.subtle.sign("HMAC", key, encoder.encode(message)),
  );
}

function constantTimeEqual(left: Uint8Array, right: Uint8Array): boolean {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left[index] ^ right[index];
  }
  return difference === 0;
}

function toBase32(bytes: Uint8Array): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let value = 0;
  let bits = 0;
  let output = "";

  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += alphabet[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += alphabet[(value << (5 - bits)) & 31];
  return output;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function fromBase64Url(value: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) return null;
  try {
    const padded = value.replaceAll("-", "+").replaceAll("_", "/").padEnd(
      Math.ceil(value.length / 4) * 4,
      "=",
    );
    const binary = atob(padded);
    return Uint8Array.from(binary, (character) => character.charCodeAt(0));
  } catch {
    return null;
  }
}
