import { NextResponse } from "next/server";

import {
  ACCESS_COOKIE_NAME,
  accessCookieOptions,
  createAccessSession,
  getAccessConfig,
  safeInternalPath,
  verifyAccessCode,
} from "@/lib/access/control";

export async function POST(request: Request) {
  const config = getAccessConfig();
  if (!config) return failure("Access is unavailable.", 503);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return failure("Access code could not be verified.", 400);
  }

  const code = isRecord(body) && typeof body.code === "string" ? body.code : "";
  if (!(await verifyAccessCode(code, config.codeSecret))) {
    return failure("Access code could not be verified.", 400);
  }

  const next = safeInternalPath(isRecord(body) ? body.next : undefined);
  const response = NextResponse.json(
    { ok: true, redirectTo: next },
    { headers: { "Cache-Control": "no-store" } },
  );
  response.cookies.set(
    ACCESS_COOKIE_NAME,
    await createAccessSession(config.sessionSecret),
    accessCookieOptions(),
  );
  return response;
}

function failure(error: string, status: number) {
  return NextResponse.json(
    { ok: false, error },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
