import { randomUUID } from "crypto";
import { type NextRequest, NextResponse } from "next/server";

import { DEVICE_ID_COOKIE } from "~/server/cookies";

const COOKIE_MAX_AGE = 365 * 24 * 60 * 60; // 1 year in seconds

export function proxy(request: NextRequest) {
  const response = NextResponse.next();

  // Check if device ID cookie exists
  if (!request.cookies.has(DEVICE_ID_COOKIE)) {
    // Generate new device ID
    const deviceId = randomUUID();

    // Set cookie with proper security settings
    response.cookies.set({
      name: DEVICE_ID_COOKIE,
      value: deviceId,
      maxAge: COOKIE_MAX_AGE,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
    });
  }

  return response;
}

// Only on vote pages: a voter always opens one before voting, so their phone has the cookie by the
// time it calls the API. Not on the API itself: on Vercel this runs as a function call of its own,
// before every request it matches. Nor on a vote page's preview image
// (/vote/<code>/opengraph-image): preview bots fetch it without cookies, and a response that sets
// one isn't cached.
export const config = {
  matcher: ["/vote/:code"],
};
