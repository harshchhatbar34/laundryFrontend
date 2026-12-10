import { INDIAN_STATES } from '../src/utils/constants';

// Filter helper mirroring SearchableSelectModal logic
function filterList(items: readonly string[] | string[], searchQuery: string): string[] {
  if (!searchQuery.trim()) return [...items];
  const query = searchQuery.toLowerCase().trim();
  return items.filter((item) => item.toLowerCase().includes(query));
}

describe('SearchableSelectModal Filter Logic — Comprehensive Tests (Positive & Negative)', () => {
  const sampleCities = [
    'Mumbai',
    'Pune',
    'Nagpur',
    'Nashik',
    'Aurangabad',
    'Solapur',
    'Thane',
    'Navi Mumbai',
  ];

  it('positive: returns all items when search query is empty or whitespace only', () => {
    expect(filterList(sampleCities, '')).toHaveLength(sampleCities.length);
    expect(filterList(sampleCities, '   ')).toHaveLength(sampleCities.length);
  });

  it('positive: filters items case-insensitively', () => {
    const resUpper = filterList(sampleCities, 'PUNE');
    const resLower = filterList(sampleCities, 'pune');
    const resMixed = filterList(sampleCities, 'PuNe');

    expect(resUpper).toEqual(['Pune']);
    expect(resLower).toEqual(['Pune']);
    expect(resMixed).toEqual(['Pune']);
  });

  it('positive: matches partial strings inside item names', () => {
    const res = filterList(sampleCities, 'mumbai');
    expect(res).toEqual(['Mumbai', 'Navi Mumbai']);
  });

  it('positive: trims leading and trailing spaces from search query', () => {
    const res = filterList(sampleCities, '  Nagpur  ');
    expect(res).toEqual(['Nagpur']);
  });

  it('negative: returns empty array when query does not match any item', () => {
    const res = filterList(sampleCities, 'Tokyo');
    expect(res).toEqual([]);
  });

  it('negative: handles special characters in query without crashing regex/includes', () => {
    const res = filterList(sampleCities, '!@#$%^&*()_+');
    expect(res).toEqual([]);
  });

  it('boundary: tests filtering on full INDIAN_STATES dataset (~36 states/UTs)', () => {
    expect(INDIAN_STATES.length).toBeGreaterThanOrEqual(28);
    const res = filterList(INDIAN_STATES, 'pradesh');
    expect(res).toEqual(
      expect.arrayContaining(['Andhra Pradesh', 'Arunachal Pradesh', 'Himachal Pradesh', 'Madhya Pradesh', 'Uttar Pradesh'])
    );
  });
});
