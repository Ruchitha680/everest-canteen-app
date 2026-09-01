import { partialSearch } from './partialSearch';

interface Entry {
  name: string;
  tags?: string | null;
}

const entries: Entry[] = [
  { name: 'Cheese Maggi', tags: 'fast' },
  { name: 'Masala Maggi' },
  { name: 'Steamed Momos' },
];

describe('partialSearch', () => {
  it.each(['', '   '])('returns every item for query %j', (query) => {
    expect(partialSearch(entries, query, (entry) => [entry.name])).toEqual(
      entries,
    );
  });

  it('matches partial text case-insensitively', () => {
    const result = partialSearch(entries, 'MAGGI', (entry) => [entry.name]);
    expect(result.map((entry) => entry.name)).toEqual([
      'Cheese Maggi',
      'Masala Maggi',
    ]);
  });

  it('searches across every provided field', () => {
    const result = partialSearch(entries, 'fast', (entry) => [
      entry.name,
      entry.tags ?? '',
    ]);
    expect(result.map((entry) => entry.name)).toEqual(['Cheese Maggi']);
  });

  it('treats missing field values as empty instead of crashing', () => {
    const result = partialSearch(entries, 'fast', (entry) => [
      entry.name,
      entry.tags,
    ]);
    expect(result.map((entry) => entry.name)).toEqual(['Cheese Maggi']);
  });

  it('ranks prefix matches above substring-only matches, keeping relative order', () => {
    const result = partialSearch(
      [
        { name: 'Cheese Maggi' },
        { name: 'Instant Masala Maggi' },
        { name: 'Maggi Classic' },
      ],
      'maggi',
      (entry) => [entry.name],
    );
    expect(result.map((entry) => entry.name)).toEqual([
      'Maggi Classic',
      'Cheese Maggi',
      'Instant Masala Maggi',
    ]);
  });

  it('treats regex-meaningful characters literally', () => {
    const result = partialSearch(entries, '(*)+.|', (entry) => [entry.name]);
    expect(result).toHaveLength(0);
  });

  it('returns an empty list when nothing matches', () => {
    const result = partialSearch(entries, 'pizza', (entry) => [entry.name]);
    expect(result).toEqual([]);
  });

  it('never returns the input array itself', () => {
    const result = partialSearch(entries, '', (entry) => [entry.name]);
    expect(result).not.toBe(entries);
  });
});
