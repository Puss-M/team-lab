/**
 * Query tokenising for search.
 *
 * Lives outside `store.ts` (server-only) so it can be unit tested directly.
 */
export function tokenise(query: string): string[] {
  return query
    .toLowerCase()
    .split(/[\s,，、]+/)
    .map((term) => term.trim())
    .filter((term) => term.length > 0)
    .slice(0, 8);
}

/** True when every term appears somewhere in the haystack, in any order. */
export function matchesAll(haystack: string, terms: string[]): boolean {
  const hay = haystack.toLowerCase();
  return terms.every((term) => hay.includes(term));
}
