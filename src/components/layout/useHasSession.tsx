"use client";

import { useSyncExternalStore, type ReactNode } from "react";

/**
 * Whether the visitor has a session cookie.
 *
 * The public site is statically rendered and cached (60s + stale-while-revalidate),
 * which is what makes it fast across the link to the Hong Kong box. Reading the
 * session in a Server Component forced every public page to render per request,
 * so the check lives here instead.
 *
 * `useSyncExternalStore` is the right primitive for this: the server snapshot is
 * `null` (so prerendered HTML carries no session-specific markup) and the client
 * snapshot reads the cookie once. Reading in an effect with setState would cause
 * a second render for no reason.
 *
 * The cookie is httpOnly, so only its presence is visible — which is all the nav
 * needs. Authorisation is still enforced server-side on every protected route.
 */
function subscribe(): () => void {
  return () => {};
}

function getSnapshot(): boolean {
  return document.cookie.includes("swift_session=");
}

function getServerSnapshot(): boolean | null {
  return null;
}

export function useHasSession(): boolean | null {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/**
 * Picks one of two branches after the client reads the cookie.
 *
 * Renders nothing during SSR so the static HTML has no session-specific markup
 * and there is nothing to mismatch during hydration.
 */
export function NavSession({
  signedInSlot,
  signedOutSlot,
}: {
  signedInSlot: ReactNode;
  signedOutSlot: ReactNode;
}) {
  const signedIn = useHasSession();
  if (signedIn === null) return null;
  return <>{signedIn ? signedInSlot : signedOutSlot}</>;
}
