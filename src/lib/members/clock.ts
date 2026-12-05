import { cache } from "react";

/**
 * A single "now" per request.
 *
 * Calling `Date.now()` while rendering a server component makes the value drift
 * between the SSR pass and the client re-render, and the React Compiler rejects
 * it outright. Wrapping it in `cache()` freezes one timestamp for the whole
 * request, so relative dates ("3 天前", "可能过期") are consistent everywhere.
 */
export const nowMs = cache(() => Date.now());

/** Whole days between an ISO timestamp and this request's "now". */
export function ageInDays(iso: string): number {
  return (nowMs() - new Date(iso).getTime()) / 86_400_000;
}
