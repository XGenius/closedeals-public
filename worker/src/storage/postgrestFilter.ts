/**
 * Build a PostgREST filter value for a case-insensitive "contains" match on
 * user text. Escapes LIKE wildcards first so they match literally, wraps the
 * value in %...%, then double-quotes it so commas, parentheses and dots cannot
 * add filter clauses to an .or() string.
 */
export function ilikeContainsValue(query: string): string {
  const likeEscaped = query.replace(/[\\%_]/g, (ch) => `\\${ch}`);
  const pattern = `%${likeEscaped}%`;
  const quoted = pattern.replace(/["\\]/g, (ch) => `\\${ch}`);
  return `"${quoted}"`;
}
