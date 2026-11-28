/**
 * Escapes PostgreSQL LIKE/ILIKE wildcards (\, %, _) so user search terms
 * match literal characters.
 */
export function escapeLike(input: string): string {
  return input.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}
