/**
 * Case-insensitive, plain-substring partial search shared by the menu and
 * ticket lists. The query is trimmed before matching (whitespace-only counts
 * as empty); internal spaces are preserved so multi-word queries still match.
 * Matching is .includes()-based, so regex-meaningful characters stay literal;
 * missing field values are treated as empty strings.
 *
 * Matches are ordered by relevance: items whose text starts with the query
 * rank first, then remaining matches keep their original relative order.
 * The returned array is always a fresh copy, never the input array itself.
 */
export function partialSearch<T>(
  items: readonly T[],
  query: string,
  fieldText: (item: T) => readonly (string | null | undefined)[],
): T[] {
  const needle = query.trim().toLowerCase();
  if (needle.length === 0) {
    return [...items];
  }

  const prefixHits: T[] = [];
  const substringHits: T[] = [];

  for (const item of items) {
    const texts = fieldText(item).map((text) => (text ?? '').toLowerCase());
    const matched = (predicate: (text: string) => boolean) =>
      texts.some(predicate);

    if (!matched((text) => text.includes(needle))) {
      continue;
    }
    if (matched((text) => text.startsWith(needle))) {
      prefixHits.push(item);
    } else {
      substringHits.push(item);
    }
  }

  return [...prefixHits, ...substringHits];
}
