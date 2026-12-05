/**
 * URL validation shared by the store and the server actions.
 *
 * Lives outside `store.ts` because that module is server-only and imports the
 * filesystem backend, which makes it untestable under `node --test`.
 *
 * Anything returned here is placed directly into an `href`, so `javascript:`
 * and `data:` have to be rejected at the boundary rather than remembered at
 * every call site.
 */
export function safeHttpUrl(value?: string): string | undefined {
  const raw = value?.trim();
  if (!raw) return undefined;
  const candidate = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(candidate);
    if (url.protocol !== "https:" && url.protocol !== "http:") return undefined;
    return url.href.slice(0, 300);
  } catch {
    return undefined;
  }
}

/**
 * Profile links, which are more constrained than a generic URL.
 *
 * Beyond the scheme check: a link must have a dotted host (so `https://foo`
 * is rejected), must not be an IP literal or localhost, and must not be a
 * known link shortener — those only appear in spam and hide the real target.
 */
const BLOCKED_HOSTS = new Set([
  "bit.ly",
  "t.cn",
  "tinyurl.com",
  "goo.gl",
  "ow.ly",
  "is.gd",
]);

function looksLikeIp(hostname: string): boolean {
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) || hostname.includes(":");
}

export function safeProfileLink(value: string): { label: string; href: string } | null {
  const href = safeHttpUrl(value);
  if (!href) return null;
  const url = new URL(href);
  const host = url.hostname.toLowerCase();
  if (!host.includes(".") || looksLikeIp(host)) return null;
  if (host === "localhost" || host.endsWith(".local")) return null;
  const bare = host.replace(/^www\./, "");
  if (BLOCKED_HOSTS.has(bare)) return null;
  return { label: bare.slice(0, 24), href: href.slice(0, 200) };
}
