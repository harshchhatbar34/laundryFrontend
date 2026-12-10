// LaundroFlow — Client-side Delivery Distance & Fee Evaluation
import type { DeliveryRange } from '../api/owner';

export interface DeliveryEvaluation {
  enabled: boolean;
  deliverable: boolean;
  distanceKm: number | null;
  deliveryFee: number;
  maxKm: number | null;
  reason?: string;
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 100) / 100;
}

export function evaluateDeliveryCharge(
  branch: any,
  address: any,
  subtotal: number,
  tenantInfo?: { deliveryEnabled?: boolean; deliveryRanges?: DeliveryRange[] } | null
): DeliveryEvaluation {
  const ranges = Array.isArray(tenantInfo?.deliveryRanges) ? tenantInfo.deliveryRanges : [];
  if (!tenantInfo?.deliveryEnabled || ranges.length === 0) {
    return { enabled: false, deliverable: true, distanceKm: null, deliveryFee: 0, maxKm: null };
  }

  const maxKm = Math.max(...ranges.map((r) => r.toKm));
  const branchCoords = branch?.location?.coordinates;
  const addrCoords = address?.location?.coordinates;

  if (!branchCoords || branchCoords.length < 2 || !addrCoords || addrCoords.length < 2) {
    return {
      enabled: true,
      deliverable: true,
      distanceKm: null,
      deliveryFee: 0,
      maxKm,
    };
  }

  const distanceKm = haversineKm(branchCoords[1], branchCoords[0], addrCoords[1], addrCoords[0]);
  const sorted = [...ranges].sort((a, b) => a.fromKm - b.fromKm);
  const matched =
    distanceKm <= sorted[0].toKm
      ? sorted[0]
      : sorted.find((r) => distanceKm > r.fromKm && distanceKm <= r.toKm) ??
        sorted.find((r) => distanceKm >= r.fromKm && distanceKm <= r.toKm) ??
        null;

  if (!matched) {
    return {
      enabled: true,
      deliverable: false,
      distanceKm,
      deliveryFee: 0,
      maxKm,
      reason: `Your address (${distanceKm.toFixed(1)} km) is outside the delivery range (up to ${maxKm} km).`,
    };
  }

  const deliveryFee =
    matched.minOrderAmount > 0 && subtotal >= matched.minOrderAmount ? 0 : matched.price;

  return {
    enabled: true,
    deliverable: true,
    distanceKm,
    deliveryFee,
    maxKm,
  };
}
