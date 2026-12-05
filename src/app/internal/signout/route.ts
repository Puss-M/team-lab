import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/members/session";

/**
 * GET sign-out. The workbench sheet uses a plain link so it works on a phone
 * without a JS handler; clearing a session cookie needs no request body.
 *
 * The redirect target is built from the forwarded host headers rather than
 * `request.url`, which behind a reverse proxy can carry the container's internal
 * hostname and send the member to a host that does not resolve.
 */
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const headers = request.headers;
  const proto = headers.get("x-forwarded-proto") ?? "https";
  const host =
    headers.get("x-forwarded-host") ??
    headers.get("host") ??
    new URL(request.url).host;

  const response = NextResponse.redirect(new URL("/", `${proto}://${host}`));
  response.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
  return response;
}
