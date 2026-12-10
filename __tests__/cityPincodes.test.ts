import { getKnownCityPincodes } from '../src/utils/cityPincodes';

describe('cityPincodes utility', () => {
  it('returns verified pincodes for Ahmedabad', () => {
    const pins = getKnownCityPincodes('Ahmedabad');
    expect(pins.length).toBeGreaterThan(30);
    expect(pins).toContain('380001');
    expect(pins).toContain('380015'); // Vastrapur / Satellite
    expect(pins).toContain('380054'); // Thaltej / Bodakdev
  });

  it('handles city with suffix "District" or "City"', () => {
    const pins1 = getKnownCityPincodes('Ahmedabad District');
    const pins2 = getKnownCityPincodes('Ahmedabad City');
    expect(pins1).toEqual(pins2);
    expect(pins1.length).toBeGreaterThan(0);
  });

  it('returns verified pincodes for other major cities', () => {
    expect(getKnownCityPincodes('Mumbai')).toContain('400001');
    expect(getKnownCityPincodes('Pune')).toContain('411001');
    expect(getKnownCityPincodes('Delhi')).toContain('110001');
    expect(getKnownCityPincodes('Surat')).toContain('395001');
    expect(getKnownCityPincodes('Vadodara')).toContain('390001');
  });

  it('returns empty array for unknown or empty city', () => {
    expect(getKnownCityPincodes('')).toEqual([]);
    expect(getKnownCityPincodes('NonExistentCityXYZ')).toEqual([]);
  });
});
