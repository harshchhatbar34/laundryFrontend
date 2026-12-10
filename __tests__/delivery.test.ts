import { haversineKm, evaluateDeliveryCharge } from '../src/utils/delivery';

describe('delivery utils', () => {
  const branch = { location: { coordinates: [72.1907, 24.2585] } }; // Deesa
  const nearAddr = { location: { coordinates: [72.2007, 24.2585] } }; // ~1.01 km
  const farAddr = { location: { coordinates: [72.5714, 23.0225] } }; // ~142 km
  const ranges = [
    { fromKm: 0, toKm: 3, price: 30, minOrderAmount: 200 },
    { fromKm: 3, toKm: 6, price: 50, minOrderAmount: 0 },
  ];

  it('computes haversine distance in km', () => {
    const km = haversineKm(24.2585, 72.1907, 24.2585, 72.2007);
    expect(km).toBeGreaterThan(0.5);
    expect(km).toBeLessThan(2);
  });

  it('returns 0 fee when delivery is disabled', () => {
    const res = evaluateDeliveryCharge(branch, nearAddr, 100, { deliveryEnabled: false, deliveryRanges: ranges });
    expect(res).toEqual({ enabled: false, deliverable: true, distanceKm: null, deliveryFee: 0, maxKm: null });
  });

  it('charges slab fee below minOrderAmount and waives at or above minOrderAmount', () => {
    const paid = evaluateDeliveryCharge(branch, nearAddr, 150, { deliveryEnabled: true, deliveryRanges: ranges });
    expect(paid.deliverable).toBe(true);
    expect(paid.deliveryFee).toBe(30);

    const free = evaluateDeliveryCharge(branch, nearAddr, 200, { deliveryEnabled: true, deliveryRanges: ranges });
    expect(free.deliverable).toBe(true);
    expect(free.deliveryFee).toBe(0);
  });

  it('marks out-of-range addresses as non-deliverable', () => {
    const res = evaluateDeliveryCharge(branch, farAddr, 500, { deliveryEnabled: true, deliveryRanges: ranges });
    expect(res.deliverable).toBe(false);
    expect(res.maxKm).toBe(6);
  });
});
