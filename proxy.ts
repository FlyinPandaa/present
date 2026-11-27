import { NextResponse, type NextRequest } from "next/server";

import {
  ACCESS_COOKIE_NAME,
  getAccessConfig,
  verifyAccessSession,
} from "@/lib/access/control";

export async function proxy(request: NextRequest) {
  const config = getAccessConfig();
  if (!config && process.env.NODE_ENV !== "production") {
    return NextResponse.next();
  }
  const valid = config
    ? await verifyAccessSession(
        request.cookies.get(ACCESS_COOKIE_NAME)?.value,
        config.sessionSecret,
      )
    : false;

  if (valid) return NextResponse.next();

  const destination = new URL("/access", request.url);
  destination.searchParams.set("next", request.nextUrl.pathname === "/camcheck" ? "/camcheck" : "/");
  if (!config) destination.searchParams.set("error", "unavailable");
  return NextResponse.redirect(destination);
}

export const config = {
  matcher: ["/", "/camcheck/:path*"],
};
