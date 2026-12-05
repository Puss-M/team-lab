import { NextResponse } from "next/server";
import { SESSION_COOKIE } from "@/lib/members/session";

/**
 * POST-only sign-out.
 *
 * v0 answered GET, so any page could log a member out with
 * `<img src="https://…/internal/signout">`. A POST is not sent with a SameSite=Lax
 * cookie cross-site, so this needs no extra token.
 *
 * The redirect target comes from the forwarded host headers rather than
 * `request.url`, which behind a reverse proxy can carry the container's
 * internal hostname.
 */
export const dynamic = "force-dynamic";

function cookieDomain(): string | undefined {
  const raw = process.env.SESSION_COOKIE_DOMAIN?.trim();
  if (!raw) return undefined;
  return raw.startsWith(".") ? raw : `.${raw}`;
}

export async function POST(request: Request) {
  const headers = request.headers;
  const proto = headers.get("x-forwarded-proto") ?? "https";
  const host =
    headers.get("x-forwarded-host") ??
    headers.get("host") ??
    new URL(request.url).host;

  const response = NextResponse.redirect(new URL("/", `${proto}://${host}`), 303);
  // Clear both the scoped and unscoped variants so a domain change cannot
  // leave a stale cookie behind.
  const domain = cookieDomain();
  response.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
  if (domain) {
    response.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0, domain });
  }
  return response;
}

/**
 * A stale bookmark or link lands here. Answer with a one-button confirm page
 * instead of signing out on a GET — the whole point of the POST above.
 */
export async function GET() {
  const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>退出登录</title>
<style>
  :root{--paper:#f4f4ef;--ink:#131510;--ink-3:#5f6359;--rule:#d1d3c8;--red:#c2301c}
  body{margin:0;min-height:100vh;display:grid;place-items:center;background:var(--paper);
    color:var(--ink);font:14px/1.7 system-ui,-apple-system,"PingFang SC",sans-serif}
  .box{width:min(340px,88vw);border:1px solid var(--rule);padding:22px}
  h1{margin:0 0 6px;font-size:17px;font-weight:600}
  p{margin:0 0 16px;color:var(--ink-3);font-size:13px}
  button{width:100%;min-height:38px;border:1px solid var(--ink);background:var(--ink);
    color:var(--paper);font-size:13px;cursor:pointer}
  button:hover{background:var(--red);border-color:var(--red)}
  a{display:block;margin-top:10px;text-align:center;color:var(--ink-3);font-size:12px}
</style></head>
<body><div class="box">
  <h1>要退出登录吗？</h1>
  <p>退出后需要重新输入邮箱和密码。</p>
  <form method="post" action="/internal/signout"><button type="submit">退出登录</button></form>
  <a href="/internal">返回实验室</a>
</div></body></html>`;
  return new NextResponse(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
